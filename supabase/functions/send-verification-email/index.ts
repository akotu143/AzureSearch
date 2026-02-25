import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface VerificationEmailRequest {
  managerEmail: string;
  userName: string;
  userEmail: string;
  verificationToken: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { managerEmail, userName, userEmail, verificationToken }: VerificationEmailRequest = await req.json();

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    
    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY not configured");
    }

    const verificationUrl = `${req.headers.get("origin") || "http://localhost:5173"}/verify?token=${verificationToken}`;

    const emailHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #2563eb; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
            .button { display: inline-block; background-color: #2563eb; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
            .info { background-color: white; padding: 15px; border-radius: 6px; margin: 15px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Manager Verification Required</h1>
            </div>
            <div class="content">
              <p>Hello,</p>
              <p>You've been listed as the reporting manager for <strong>${userName}</strong> (${userEmail}) who is requesting access to the Prasad AI Architect Platform.</p>
              
              <div class="info">
                <strong>Employee Details:</strong><br>
                Name: ${userName}<br>
                Email: ${userEmail}
              </div>

              <p>Please click the button below to verify that you supervise this employee:</p>
              
              <p style="text-align: center;">
                <a href="${verificationUrl}" class="button">Verify Employee</a>
              </p>

              <p style="font-size: 12px; color: #666; margin-top: 30px;">
                If you did not expect this email or do not supervise this person, please ignore this message.
              </p>
            </div>
          </div>
        </body>
      </html>
    `;

    const emailText = `
Manager Verification Required

Hello,

You've been listed as the reporting manager for ${userName} (${userEmail}) who is requesting access to the Prasad AI Architect Platform.

Employee Details:
Name: ${userName}
Email: ${userEmail}

Please visit this link to verify that you supervise this employee:
${verificationUrl}

If you did not expect this email or do not supervise this person, please ignore this message.
    `;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "Prasad AI Platform <onboarding@resend.dev>",
        to: [managerEmail],
        subject: `Verification Required: ${userName} - Prasad AI Platform`,
        html: emailHtml,
        text: emailText,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(`Failed to send email: ${JSON.stringify(data)}`);
    }

    return new Response(
      JSON.stringify({ success: true, message: "Verification email sent successfully", emailId: data.id }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error sending verification email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});