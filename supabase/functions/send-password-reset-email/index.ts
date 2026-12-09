import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const APP_URL = Deno.env.get('APP_URL') || 'https://myvigil.co';

interface PasswordResetRequest {
  email: string;
  userName?: string;
  redirectTo?: string;
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Origens permitidas como destino do link de recuperação. O link do e-mail
 * aponta para uma dessas origens e carrega o token; se aceitássemos qualquer
 * `redirectTo`, um atacante poderia pedir o reset de uma vítima apontando para
 * o próprio domínio e roubar o token (account takeover).
 * Para previews da Vercel, liste-as em ALLOWED_REDIRECT_ORIGINS (separadas por
 * vírgula). NÃO use curinga *.vercel.app (qualquer pessoa cria um).
 */
function getAllowedOrigins(): string[] {
  const origins = new Set<string>();
  const add = (value?: string | null) => {
    if (!value) return;
    try {
      origins.add(new URL(value.trim()).origin);
    } catch { /* ignora valores inválidos */ }
  };
  add(APP_URL);
  add(Deno.env.get('FRONTEND_URL'));
  (Deno.env.get('ALLOWED_REDIRECT_ORIGINS') ?? '').split(',').forEach(add);
  // Variante www/apex do domínio principal
  try {
    const u = new URL(APP_URL);
    add(u.hostname.startsWith('www.')
      ? `${u.protocol}//${u.hostname.slice(4)}`
      : `${u.protocol}//www.${u.hostname}`);
  } catch { /* ignora */ }
  add('http://localhost:3000');
  add('http://localhost:5173');
  return [...origins];
}

function resolveBaseUrl(redirectTo?: string): string {
  const fallback = new URL(APP_URL).origin;
  if (!redirectTo) return fallback;
  try {
    const origin = new URL(redirectTo).origin;
    return getAllowedOrigins().includes(origin) ? origin : fallback;
  } catch {
    return fallback;
  }
}

// Rate limit best-effort por instância (evita e-mail bombing do mesmo endereço)
const lastRequestByEmail = new Map<string, number>();
const MIN_INTERVAL_MS = 60_000;

/**
 * Gera o HTML do email de recuperação de senha
 */
function generatePasswordResetEmailHtml(
  email: string,
  resetLink: string,
  userName?: string
): string {
  const displayName = escapeHtml(userName || email.split('@')[0]);
  
  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Recuperação de Senha - Vigil</title>
  <!--[if gte mso 9]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:AllowPNG/>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml>
  <![endif]-->
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f3f4f6; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);">
          
          <!-- Header -->
          <tr>
            <td style="background-color: #667eea; padding: 48px 32px; text-align: center;">
              <!--[if gte mso 9]>
              <v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;height:200px;">
                <v:fill type="gradient" color="#667eea" color2="#764ba2" angle="135" />
                <v:textbox inset="0,0,0,0">
              <![endif]-->
              <div>
                <img src="https://myvigil.co/logo.png" alt="Vigil Logo" style="width: 80px; height: 80px; margin: 0 auto 16px; display: block;" />
                <h1 style="margin: 0 0 8px 0; color: #ffffff; font-size: 32px; font-weight: 700; letter-spacing: -0.5px;">Recuperação de Senha</h1>
                <p style="margin: 0; color: #ffffff; font-size: 16px;">Vigil</p>
              </div>
              <!--[if gte mso 9]>
                </v:textbox>
              </v:rect>
              <![endif]-->
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 48px 40px;">
              <p style="margin: 0 0 24px 0; font-size: 18px; line-height: 1.6; color: #1f2937;">
                Olá <strong style="color: #667eea;">${displayName}</strong>,
              </p>
              
              <p style="margin: 0 0 24px 0; font-size: 16px; line-height: 1.7; color: #4b5563;">
                Recebemos uma solicitação para redefinir a senha da sua conta no Vigil. Se você não fez essa solicitação, pode ignorar este email com segurança.
              </p>

              <!-- CTA Button -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin: 32px 0;">
                <tr>
                  <td align="center">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${resetLink}" style="height:54px;v-text-anchor:middle;width:300px;" arcsize="22%" strokecolor="#667eea" fillcolor="#667eea">
                      <w:anchorlock/>
                      <center style="color:#ffffff;font-family:sans-serif;font-size:16px;font-weight:bold;">Redefinir Minha Senha</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <table cellpadding="0" cellspacing="0" style="background-color: #667eea; border-radius: 12px; box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);">
                      <tr>
                        <td align="center" style="padding: 18px 48px; background-color: #667eea; border-radius: 12px;">
                          <a href="${resetLink}" style="display: inline-block; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; letter-spacing: 0.3px;">
                            Redefinir Minha Senha
                          </a>
                        </td>
                      </tr>
                    </table>
                    <!--<![endif]-->
                  </td>
                </tr>
              </table>

              <!-- Alternative Link -->
              <p style="margin: 24px 0 0 0; font-size: 14px; line-height: 1.6; color: #6b7280;">
                Se o botão não funcionar, copie e cole o link abaixo no seu navegador:
              </p>
              <p style="margin: 12px 0 0 0; font-size: 13px; line-height: 1.6; color: #667eea; word-break: break-all;">
                ${resetLink}
              </p>

              <!-- Security Notice -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top: 32px;">
                <tr>
                  <td style="padding: 20px; background-color: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 8px;">
                    <p style="margin: 0 0 8px 0; font-size: 14px; font-weight: 600; color: #92400e;">
                      🔒 Segurança
                    </p>
                    <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #78350f;">
                      Este link expira em <strong>1 hora</strong>. Por segurança, não compartilhe este link com ninguém. A equipe do Vigil nunca solicitará sua senha por email.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 32px 40px; text-align: center; border-top: 2px solid #e5e7eb;">
              <img src="https://myvigil.co/logo.png" alt="Vigil Logo" style="width: 48px; height: 48px; margin: 0 auto 12px; display: block; object-fit: contain;" />
              <p style="margin: 0 0 8px 0; font-size: 16px; font-weight: 700; color: #111827;">Vigil</p>
              <p style="margin: 0 0 4px 0; font-size: 14px; color: #6b7280;">
                A plataforma para compartilhar e discutir teorias
              </p>
              <p style="margin: 16px 0 0 0; font-size: 12px; color: #9ca3af;">
                Se você não solicitou esta recuperação de senha, pode ignorar este email com segurança.
              </p>
              
              <div style="margin-top: 24px; padding-top: 24px; border-top: 1px solid #e5e7eb;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" style="padding: 0 8px;">
                      <a href="${APP_URL}" style="color: #667eea; text-decoration: none; font-size: 13px; font-weight: 600;">Início</a>
                    </td>
                    <td align="center" style="padding: 0 8px;">
                      <a href="${APP_URL}/support" style="color: #667eea; text-decoration: none; font-size: 13px; font-weight: 600;">Suporte</a>
                    </td>
                    <td align="center" style="padding: 0 8px;">
                      <a href="${APP_URL}/privacy" style="color: #667eea; text-decoration: none; font-size: 13px; font-weight: 600;">Privacidade</a>
                    </td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

serve(async (req) => {
  // CORS headers
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { status: 405, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body: PasswordResetRequest = await req.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const redirectTo = body.redirectTo;

    if (!email || email.length > 254 || !email.includes('@')) {
      return new Response(
        JSON.stringify({ error: 'Email é obrigatório' }),
        { status: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
      );
    }

    // Resposta idêntica exista o usuário ou não (evita enumeração de contas).
    const genericOk = () => new Response(
      JSON.stringify({ success: true, message: 'Se o e-mail existir, enviaremos o link.' }),
      { status: 200, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
    );

    // Rate limit best-effort: 1 envio por minuto por e-mail
    const now = Date.now();
    const last = lastRequestByEmail.get(email);
    if (last && now - last < MIN_INTERVAL_MS) {
      return genericOk();
    }
    lastRequestByEmail.set(email, now);
    if (lastRequestByEmail.size > 5000) lastRequestByEmail.clear();

    // Gerar token de recuperação com Supabase Admin
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const baseUrl = resolveBaseUrl(redirectTo);

    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: { redirectTo: baseUrl },
    });

    if (linkError || !linkData) {
      // Usuário inexistente não é erro do ponto de vista do cliente
      const notFound = (linkError as any)?.status === 404
        || (linkError as any)?.code === 'user_not_found'
        || /not found|no user/i.test(linkError?.message ?? '');
      if (notFound) {
        lastRequestByEmail.delete(email);
        return genericOk();
      }
      console.error('Erro ao gerar link de recuperação:', linkError);
      throw new Error('Falha ao gerar link de recuperação');
    }

    // Link para o NOSSO app com token_hash (em vez do action_link do Supabase).
    // O action_link é de uso único e é "consumido" por scanners de e-mail
    // (Outlook SafeLinks, Gmail etc.), causando "link expirado". Com token_hash
    // o token só é consumido quando o usuário clica em "Continuar" no app
    // (verifyOtp).
    const hashedToken = linkData.properties?.hashed_token;

    if (!hashedToken) {
      throw new Error('Link de recuperação não foi gerado');
    }

    const resetLink = `${baseUrl}/?token_hash=${encodeURIComponent(hashedToken)}&type=recovery`;

    // Nome vem dos metadados do usuário, nunca do corpo da requisição
    const meta = (linkData.user?.user_metadata ?? {}) as Record<string, unknown>;
    const metaName = [meta.first_name, meta.last_name].filter(Boolean).join(' ').trim()
      || (typeof meta.username === 'string' ? meta.username : '');

    // Gerar HTML do email
    const emailHtml = generatePasswordResetEmailHtml(email, resetLink, metaName || undefined);

    // Enviar email via Resend
    if (RESEND_API_KEY) {
      const resendResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: 'Vigil <suporte@myvigil.co>',
          to: [email],
          subject: '🔐 Recuperação de Senha - Vigil',
          html: emailHtml,
        }),
      });

      if (!resendResponse.ok) {
        const error = await resendResponse.text();
        console.error('Erro ao enviar email via Resend:', error);
        throw new Error('Falha ao enviar email');
      }

      return new Response(
        JSON.stringify({ success: true, message: 'Email enviado com sucesso' }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
          },
        }
      );
    } else {
      // Se não há RESEND_API_KEY, retornar erro
      // (o frontend deve usar resetPasswordForEmail do Supabase como fallback)
      throw new Error('RESEND_API_KEY não configurado');
    }
  } catch (error) {
    console.error('Erro ao processar recuperação de senha:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Erro ao processar solicitação' }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  }
});

