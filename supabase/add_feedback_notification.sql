-- Emails dentalcomparenz@gmail.com when someone reports a review ("Report
-- this review" on clinic pages), suggests a correction to a clinic, or
-- leaves a written comment in the Feedback panel. Plain Yes/No answers with no comment don't send an email.
--
-- Uses the same Resend key in Supabase Vault ('resend_api_key') as
-- add_claim_notification.sql, so no new secret is needed. Run this whole
-- file once in the Supabase SQL Editor.

create extension if not exists pg_net;

create or replace function public.notify_new_feedback()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  api_key text;
  is_report boolean;
  is_correction boolean;
  subject text;
  email_html text;
begin
  is_report := coalesce(new.page_url, '') like '%report_review=%';
  is_correction := coalesce(new.page_url, '') like '%suggest_correction=%';

  -- Only reports and written comments are worth an email
  if not is_report and coalesce(trim(new.comment), '') = '' then
    return new;
  end if;

  select decrypted_secret into api_key
  from vault.decrypted_secrets
  where name = 'resend_api_key'
  limit 1;

  if api_key is null then
    return new;  -- secret not configured: never block the insert
  end if;

  subject := case when is_report then 'Review reported on DentalCompare'
                  when is_correction then 'Correction suggested: ' ||
                    left(coalesce(substring(new.comment from 'CORRECTION: ([^\n\r]*)'), 'DentalCompare'), 120)
                  else 'New feedback comment on DentalCompare' end;

  email_html := format(
    '<p><strong>%s</strong></p>' ||
    '<p><strong>Page:</strong> https://dentalcompare.co.nz%s</p>' ||
    '<p><strong>Found what they were looking for:</strong> %s</p>' ||
    '<p style="white-space:pre-wrap">%s</p>',
    replace(replace(subject, '<', '&lt;'), '>', '&gt;'),
    replace(replace(replace(coalesce(new.page_url, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
    coalesce(new.found_it::text, '(not asked)'),
    replace(replace(coalesce(new.comment, ''), '<', '&lt;'), '>', '&gt;')
  );

  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || api_key
    ),
    body := jsonb_build_object(
      'from', 'Dental Compare <no-reply@dentalcompare.co.nz>',
      'to', array['dentalcomparenz@gmail.com'],
      'subject', subject,
      'html', email_html
    )
  );

  return new;
end;
$$;

drop trigger if exists on_feedback_created on feedback;

create trigger on_feedback_created
  after insert on feedback
  for each row
  execute function public.notify_new_feedback();
