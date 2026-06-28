import nodemailer from "nodemailer";

import { env, isEmailConfigured } from "../config/env";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!isEmailConfigured()) {
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }

  return transporter;
}

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  const mailer = getTransporter();

  if (!mailer) {
    console.log("[email:dev-fallback]", {
      to: input.to,
      subject: input.subject,
      preview: input.text ?? input.html.slice(0, 120),
    });
    return false;
  }

  await mailer.sendMail({
    from: env.emailFrom,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
  });

  return true;
}

export async function sendMagicLinkEmail(
  candidateName: string,
  candidateEmail: string,
  jobTitle: string,
  magicLink: string
): Promise<void> {
  await sendEmail({
    to: candidateEmail,
    subject: `Complete your application for ${jobTitle} — ROVE Hire`,
    text: `Hi ${candidateName}, complete your application here: ${magicLink}`,
    html: `
      <p>Hi ${candidateName},</p>
      <p>You have been invited to complete your application for <strong>${jobTitle}</strong>.</p>
      <p><a href="${magicLink}">Complete your application</a></p>
      <p>This link expires in 14 days and can only be used once.</p>
    `,
  });
}

export async function sendApplicationSubmittedEmails(
  candidateName: string,
  candidateEmail: string,
  jobTitle: string
): Promise<void> {
  await sendEmail({
    to: candidateEmail,
    subject: `Application received — ${jobTitle}`,
    html: `<p>Hi ${candidateName},</p><p>Your application for <strong>${jobTitle}</strong> was submitted successfully. Our HR team will review it soon.</p>`,
  });

  if (env.hrNotificationEmail) {
    await sendEmail({
      to: env.hrNotificationEmail,
      subject: `New application submitted — ${candidateName}`,
      html: `<p><strong>${candidateName}</strong> submitted the application form for <strong>${jobTitle}</strong>.</p>`,
    });
  }
}

export async function sendInterviewScheduledEmail(
  candidateName: string,
  candidateEmail: string,
  jobTitle: string,
  scheduledAt: Date,
  interviewerName: string,
  type: string,
  meetLink?: string
): Promise<void> {
  const meetSection = meetLink
    ? `<li><strong>Google Meet:</strong> <a href="${meetLink}">Join meeting</a></li>`
    : "";

  await sendEmail({
    to: candidateEmail,
    subject: `Interview scheduled — ${jobTitle}`,
    html: `
      <p>Hi ${candidateName},</p>
      <p>Your <strong>${type}</strong> interview for <strong>${jobTitle}</strong> is scheduled.</p>
      <ul>
        <li><strong>Date:</strong> ${scheduledAt.toLocaleString()}</li>
        <li><strong>Interviewer:</strong> ${interviewerName}</li>
        ${meetSection}
      </ul>
      ${meetLink ? `<p><a href="${meetLink}">Click here to join the Google Meet</a></p>` : ""}
    `,
  });
}

export async function sendOfferSentEmail(
  candidateName: string,
  candidateEmail: string,
  jobTitle: string
): Promise<void> {
  await sendEmail({
    to: candidateEmail,
    subject: `Offer documents ready — ${jobTitle}`,
    html: `<p>Hi ${candidateName},</p><p>Your offer letter and NDA for <strong>${jobTitle}</strong> have been prepared. Our HR team will contact you with next steps.</p>`,
  });
}

export async function sendStatusUpdateEmail(
  candidateName: string,
  candidateEmail: string,
  jobTitle: string,
  statusLabel: string,
  reason?: string
): Promise<void> {
  await sendEmail({
    to: candidateEmail,
    subject: `Application update — ${jobTitle}`,
    html: `
      <p>Hi ${candidateName},</p>
      <p>Your application status for <strong>${jobTitle}</strong> is now: <strong>${statusLabel}</strong>.</p>
      ${reason ? `<p>${reason}</p>` : ""}
    `,
  });
}
