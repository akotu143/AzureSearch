# Email Verification Setup Guide

This application uses **Resend** for sending verification emails to managers. Follow these steps to set it up:

## Step 1: Create a Free Resend Account

1. Go to [https://resend.com/signup](https://resend.com/signup)
2. Sign up for a free account (100 emails/day free tier)
3. Verify your email address

## Step 2: Get Your API Key

1. After logging in, go to [https://resend.com/api-keys](https://resend.com/api-keys)
2. Click "Create API Key"
3. Give it a name (e.g., "Prasad AI Platform")
4. Copy the API key (it starts with `re_`)

## Step 3: Add the API Key to Supabase

1. Go to your Supabase project dashboard: [https://supabase.com/dashboard](https://supabase.com/dashboard)
2. Navigate to **Project Settings** > **Edge Functions**
3. Scroll down to **Secrets**
4. Click "Add a new secret"
5. Set:
   - Name: `RESEND_API_KEY`
   - Value: Your Resend API key (paste the key you copied)
6. Click "Save"

## Step 4: Test the Email Flow

1. Sign up for a new account
2. Enter your manager's email address
3. The manager should receive a verification email with a link
4. When they click the link, your account will be verified

## Important Notes

- The free tier includes 100 emails per day
- Emails are sent from `onboarding@resend.dev` by default
- To use a custom domain, upgrade your Resend account and update the edge function

## Troubleshooting

If emails are not being sent:

1. Check that the `RESEND_API_KEY` is correctly set in Supabase Edge Functions secrets
2. Check the browser console for any error messages
3. Verify that the manager's email is a valid `@miraclesoft.com` address
4. Check Resend logs at [https://resend.com/logs](https://resend.com/logs)

## Current Status

The email functionality is now fully implemented and ready to use once you add the Resend API key!
