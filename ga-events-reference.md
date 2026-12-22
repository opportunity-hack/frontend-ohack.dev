# OHack Google Analytics Event Tracking Reference

This document provides a comprehensive reference of all Google Analytics events tracked across the OHack application. Use this to inform business decisions and optimize user experience based on analytics data.

## Event Tracking Implementation

The application uses a dual-tracking approach that sends events to both Google Analytics and Facebook Pixel. The main implementation is in `src/lib/ga/index.js`:

```javascript
// log specific events happening for both Google Analytics and Facebook Pixel
export const trackEvent = ({ action, params }) => {
  if (typeof window !== 'undefined') {
    // Google Analytics
    window.gtag('event', action, params);
    
    // Facebook Pixel
    if (ReactPixel) ReactPixel.track(action, params);
  }
}
```

## User Engagement Events

### Navigation & CTA Interactions

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `slack_button` | User clicks to join Slack | `{ action_name: "open_join_slack" }` | Track community growth funnel |
| `button_submit_project` | User clicks to submit nonprofit project | `{ action_name: "Submit new nonprofit project" }` | Measure nonprofit interest |
| `button_profile` | User navigates to profile page | `{ action_name: "clicked to see profile" }` | Track user engagement with profiles |
| `button_donate` | User clicks donation link | `{ action_name: "donate" }` | Track donation conversion funnel |
| `button_request` | User requests a hackathon | `{ action_name: "request_hackathon" }` | Measure demand for organized events |
| `button_see_all` | User clicks to see all projects | `{ action_name: "see_all_nonprofit_projects" }` | Track project discovery behavior |
| `home_blog_post` | Homepage "From the blog" band: user clicks a post (featured card = position 1, rows = 2–3). Structured NAVIGATION/CLICK event via the homepage `track()` | `{ button_text: <post title>, post_id, position }` | Measure whether the homepage drives blog readership |
| `home_blog_all_posts` | Homepage "From the blog" band: "All posts →" link to `/blog` | `{ button_text: "All posts" }` | Track blog index discovery from the landing page |
| `navigation_click` (`event_label: "blog_list_post"`) | `/blog` index: a post title / "Read the post" click, via `trackStructuredEvent(NAVIGATION, CLICK, "blog_list_post")` | `{ post_id, position }` (1-based; cards are 1–8, rows 9+) | Which positions on the index actually get read; whether rows below the cards earn their place |
| `content_search` (`event_label: "blog_content"`) | `/blog` search — **debounced 500ms** since Nov 2026 (was one event per keystroke) | `{ search_term }` | What readers look for |

### Authentication Events

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `login_slack` | User logs in via Slack | `{ current_page: [path] }` | Track where users login from |
| `signup_slack` | User signs up via Slack | `{ current_page: [path] }` | Identify signup sources |
| `CompleteRegistration` | User completes registration | `{}` | Measure signup completion rate |
| `Login Email Set` | Logged-in user identified to analytics (Navbar) | `{}` | Session-level login signal |
| `user_identify` | Emitted by `ga.set(email)` alongside `gtag('set','user_data')` | `{ event_category: "user", event_label: "user", email_hash }` | Ties sessions to a hashed identity |

**Dedupe (Sep 2026):** `Login Email Set` and `user_identify` fire at most **once per email per page session**. The Navbar effect keys on `user?.email` (a string) with a `useRef` guard — never on the `user` object, whose identity changes across renders and previously produced ~130K junk hits per 90 days.

### Content Interaction

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `faq_item_expanded` | User expands FAQ item | `{ faq_question: [question] }` | Identify common user questions |
| `faq_search` | User searches in FAQ | `{ search_term: [term] }` | Understand user information needs |

### Form Interactions

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `input` | Form field changed | `{ category: [form_name], label: [field_name] }` | Track form completion patterns |
| `submit` | Form submitted | `{ category: [form_name], label: [status], value: [amount] }` | Measure conversion rates |

- `contact_sign_in_click` - A signed-out visitor pressed the sign-in button on `/contact` (`page: "contact"`, `event_label`: `gate` = the card in place of the form, `session_expired` = the login ended before the message was sent)

## Hackathon Request Form Events

The hackathon request form at `/hack/request.js` implements detailed event tracking:

```javascript
// Track form field changes
trackEvent("input", "CreateHackathon", `${name}_changed`);

// Track form submission
trackEvent("submit", "CreateHackathon", "form_submitted", formData.budget);
```

This provides insights into:
- Which fields users interact with most
- Where users abandon the form
- Budget ranges being requested
- Conversion rate from form start to submission

## Error Tracking

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `404_error` | User encounters 404 page | `{ page_path: [path] }` | Identify broken links and improve navigation |

## Profile Activity

The profile component tracks various user interactions with their profile:

```javascript
// Set user data for analytics
if (user && user.email) {
  set(user.email);
}
```

This enables:
- User segmentation in analytics
- Tracking profile completion rates
- Identifying most commonly filled profile fields

## Donation & Conversion Events

`donation_interaction` (from the Givebutter widget) is the **primary donation signal**. `donation_completed` and `npo_form_submit` exist purely so GA4 can mark them as **key events** — GA4 key events match on event *name* only, not on a parameter, so a single event with a type parameter can't be used as a conversion.

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `donation_interaction` | `GiveButterWidget.js` `trackDonationEvent` | `{ event_category: "GiveButter", event_label: "<context>_<eventType>", custom_parameter_user_id, custom_parameter_application_type }` | Fires for `widget_loaded`, `donation_started`, `donation_completed`. Primary funnel signal; keep it. |
| `donation_completed` | `GiveButterWidget.js` (`donation_completed` case only) | `{ value: <amount>, currency: "USD" }` | **GA4 key event.** Fired in addition to `donation_interaction`. `value` omitted when the widget doesn't report a numeric amount. |
| `donation_click` | `design/DonateNudge.js` `trackDonateClick(placement)` | `{ event_category: "donation", event_label: "donate_click", placement, destination: "givebutter" }` | Link-out clicks to the Givebutter general fund (homepage band, onboarding, FAQ). Not a completed donation. |
| `npo_form_submit` | `pages/nonprofits/apply/index.js` `handleSubmit` (live form) and `hooks/use-nonprofit.js` `handle_npo_form_submission` (legacy, uncalled) | `{ form_name: "nonprofit_application" }` | **GA4 key event.** Fires only after a successful `response.ok` / `data.message`. Complements the structured `form_complete` event on the same path. |

### Google Ads

- The Ads tag is configured in `_document.js` from `NEXT_PUBLIC_GOOGLE_ADS_ID` = `AW-11474351176`, which is the **Google tag id** of account **371-489-1437** (an Ads tag id is not the customer id; `AW-3714891437` was briefly shipped in Sep 2026 and pinged a nonexistent tag). Unset → no Ads `config` call at all.
- Blog conversion (`SingleNews.js` `gaButton`): every `gaButton` call sends `conversion` with `send_to: AW-11474351176/2qwxCOXE8vccEMjost8q` — the "News button click" conversion action (secondary, page-view category) in that account. The older label `JCk6COG-q4kZEMjost8q` was a deleted action in the same account. Setting `GOOGLE_ADS_BLOG_CONVERSION_LABEL = null` skips the ping.
- GA4's Google tag `G-EM3BV6M5EF` is combined with `AW-11474351176` (destinations: ohack.dev GA4 + Opportunity Hack Inc. Ads only). `AW-10941512308` is the cancelled Ads account 659-034-6027 and was split off on 2026-09-17 — never re-add it as a tag id or destination.

## Team Dashboard, Project Pages & Hackers' Choice (Sep 2026)

Events added by the DevPost-replacement work (`docs/plans/team-dashboard-devpost-replacement.md`). Dashboard/vote events fire via `trackEvent({ action, params })`; admin events via `trackStructuredEvent(EventCategory.ADMIN, action, label, value)` (which sets `event_category` + `event_label`).

### Team dashboard (`/hack/[event_id]/manageteam`, `event_category: "engagement"`)

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `team_dashboard_view` | `pages/hack/[event_id]/manageteam.js` | `{ event_category, event_label: <team status>, event_id }` | Once per page load (ref guard) when a team is present. Funnel top for everything below. |
| `team_deadline_strip_view` | `TeamDashboard/DeadlineStrip.js` | `{ event_category, event_label: <deadlineState kind: open\|late_open\|closed\|submitted\|event_ends\|none> }` | Once per mount. Compare `submitted` vs `closed` counts to measure late-submission drop. |
| `team_project_saved` | `TeamDashboard/ProjectWriteupEditor.js` | `{ event_category, event_label: <team id> }` | First successful autosave per page load only (not every keystroke). |
| `team_project_conflict_resolved` | `TeamDashboard/ProjectWriteupEditor.js` | `{ event_category, event_label: "<field>:mine" \| "<field>:theirs" }` | A teammate saved the same write-up field first and this person chose which version to keep. |
| `team_project_submitted` | `TeamDashboard/ProjectWriteupEditor.js` | `{ event_category, event_label: "submitted" \| "late" }` | Fired after `POST /api/team/<id>/project/submit` succeeds. The core conversion of the dashboard. |
| `team_demo_video_saved` | `TeamDashboard/DemoVideoEditor.js` | `{ event_category, event_label: <team id> }` | Successful `POST /demo-video`. |
| `team_demo_video_help_open` | `TeamDashboard/DemoVideoEditor.js` | `{ event_category }` | First time the "Free tools and other places to host" disclosure opens per mount. |
| `team_demo_video_check_click` | `TeamDashboard/DemoVideoEditor.js` | `{ event_category, event_label: <team id> }` | "Check it plays ↗" opened the saved link. |
| `team_demo_video_unavailable_warning` | `TeamDashboard/DemoVideoEditor.js` | `{ event_category, event_label: <team id> }` | YouTube oEmbed said the link can't be played by others (Private?). Once per distinct URL. |
| `team_devpost_saved` | `TeamDashboard/DevPostEditor.js` | `{ event_category, event_label: <team id> }` | Successful `POST /devpost` (DevPost is optional now — expect this to trend down). |
| `team_mentor_availability_toggled` | `TeamDashboard/MentorAvailabilityToggle.js` | `{ event_category, event_label: "open" \| "heads_down" }` | Signal-only toggle; fired on the optimistic change (reverted UI does not un-fire). |
| `team_slack_tip_click` | `TeamDashboard/SlackCoachCard.js` | `{ event_category, event_label: <tip id> }` | Which Slack coaching tips get used (standup template copy, ask-a-mentor, pin links, threads). |
| `team_gateway_model_select` | `TeamDashboard/GatewayKeyCard.js` | `{ event_category, event_label: "<key slug>_<model>" }` | A model chip was picked; the setup snippets switch to that model. Fired only on a change. |

### "Your teams" card on `/profile` (Nov 2026, `event_category: "engagement"`)

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `profile_my_teams_click` | Click on a link in the profile's "Your teams" card | `{ event_label: "manage" \| "team_page" \| "find_team" \| "create_team" \| "browse_events", event_id? }` | Does the profile actually route people to their team dashboard / team formation |

### Giveaways tab on `/profile#giveaways` (Nov 2026, `event_category: "engagement"`)

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `giveaway_enter` | First save of a giveaway entry (`Profile/Giveaways/GiveawaysTab.jsx`) | `{ event_label: <giveaway_id>, value: <prizes picked> }` | How many people enter, and for how many prizes |
| `giveaway_update` | Saved again (changed picks or refreshed entry count) | `{ event_label: <giveaway_id>, value: <prizes picked> }` | Do people come back after improving their profile |
| `giveaway_withdraw` | Withdrew after the two-step confirm | `{ event_label: <giveaway_id>, value: <prizes they had picked> }` | Friction / regret signal |

### Participation letters (`/profile#volunteer-history` + `/letters/verify/[id]`, Nov 2026)

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `letter_request` | "Download signed letter" issued (or re-returned) a letter (`Profile/Letters/LetterDialog.jsx`) | `{ event_id, role, created }` | How many people self-serve a letter instead of emailing staff |
| `letter_download` | The signed PDF was downloaded | `{ event_id, role, source: "dialog" \| "profile" }` | Repeat use of letters |
| `letter_verify_view` | Someone opened a public verification link | `{ status: "valid" \| "revoked" \| "not_found" \| "unavailable" }` | Are employers/schools actually checking letters |

### Team membership (`/hack/[event_id]#teams` cards + `/hack/[event_id]/team/[team_id]#members`, Nov 2026, `event_category: "engagement"`)

Fired from `src/lib/teamMembershipApi.js` — the one client both pages use — only after the backend confirmed the change (never on a 200 + "Error: …" soft failure).

| Event Name | Description | Parameters | Business Value |
|------------|-------------|------------|---------------|
| `team_join` | Hacker joined a team | `{ event_label: "event_page" \| "team_page", event_id, team_id }` | Which surface forms teams; join volume per event |
| `team_leave` | Member left a team | `{ event_label: "event_page" \| "team_page" \| "team_dashboard", event_id, team_id }` | Churn between teams before/during the event |
| `team_invite_copy` | `Teams/TeamInviteKit.js` | `{ event_label: "message" \| "link", source: "team_dashboard" \| "team_page", event_id }` | Teams bringing teammates who weren't on Slack at creation onto the roster |

### Hackers' Choice peer vote (`/hack/[event_id]/vote` + CTAs)

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `peer_vote_view` | `PeerVote/PeerVotePage.js` | `{ event_label: <slate status: disabled\|not_eligible\|upcoming\|open\|voted\|closed\|voided>, event_id, page: "hackers_choice_vote" }` | Once per distinct status per page visit (not re-fired by the upcoming-state refocus poll). `disabled` also covers a 404 from an older backend. |
| `peer_vote_cta_click` | `PeerVote/PeerVoteCTA.js` | `{ event_label: "event" \| "dashboard", event_id }` | Which surface drove the voter to the page (event page vs team dashboard card). |
| `peer_vote_submitted` | `PeerVote/PeerVotePage.js` | `{ value: <number of picks>, event_id, page: "hackers_choice_vote" }` | Ballot accepted (`POST …/peer-vote/ballot`). Re-votes fire again. No tallies are ever exposed to the client. |

### Mentor dashboard (`/mentor`, Nov 2026)

The mentor counterpart of `/judge`. Events fire via `trackEvent({ action, params })`; every one carries `page: "mentor_dashboard"`.

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `mentor_dash_view` | `pages/mentor/index.js` | `{ event_label: "api" \| "probe", value: <events listed> }` | Once per visit when the list is ready. `probe` = the batched `GET /api/mentor/me/events` 404'd (older backend) and the page fell back to per-event application probes of current hackathons. |
| `mentor_dash_open_checkin` | `pages/mentor/index.js` | `{ event_label: <event_id>, phase: "live" \| "upcoming" \| "past" }` | Click-through to `/hack/<event>/mentor-checkin` from an approved card. |
| `mentor_dash_edit_application` | `pages/mentor/index.js` | `{ event_label: <event_id> }` | "Review your application" on a pending/waitlisted card. |
| `mentor_dash_apply_click` | `pages/mentor/index.js` | `{ event_label: <event_id> }` | "Apply to mentor" on a current event the mentor hasn't applied to (empty state or "Also happening" rows). |
| `mentor_dash_guide_click` | `pages/mentor/index.js` | `{ event_label: "about" \| "overview" \| "slack" }` | Guide band / quick-reference links to `/about/mentors`, the overview video, or #ask-a-mentor. |
| `mentor_checkin_gate_view` | `pages/hack/[event_id]/mentor-checkin.js` | `{ page: "mentor_checkin", event_label: "logged_out" \| "event_error" \| "mentor_error" \| "not_applied" \| "pending" \| "not_selected" \| "ready_upcoming" \| "ready_open" \| "ready_closed", event_id }` | Once per distinct state per visit on the mentor check-in page (Nov 2026) — `ready_upcoming` counts approved mentors who arrive before check-in opens. |

### Share cards (`/hack/[event_id]/share/[type]/[volunteer_id]`, Nov 2026)

Participant share cards (branded PNG + landing page + share kit). All fire via `trackEvent({ action, params })` with `page: "share_card"` unless noted; `event_id` is the hackathon.

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `share_card_view` | `pages/hack/[event_id]/share/[type]/[volunteer_id].js` | `{ event_label: <type>, event_id, voice: "self" \| "other" }` | Once per visit. `self` = arrived via a `#kit` deep link (own application page / `/mentor` / event-page band). |
| `share_card_kit_open` | same page | `{ event_label: "self" \| "other", event_id }` | Visitor expanded the kit by hand ("This is me" / "Share X's card"). Owners (via `useMyEventRoles`) and `#kit` arrivals open it automatically. |
| `share_card_landing_cta` | same page | `{ event_label: "hacker" \| "mentor" \| "judge" \| "volunteer" \| "event" \| "next_event" \| "results", event_id }` | The recruiting loop: a viewer of someone's shared card clicked an apply/event link. |
| `share_card_format` | `components/ShareCard/ShareKit.js` | `{ event_label: "og" \| "square" \| "story", event_id }` | Format toggle. |
| `share_card_download` | `ShareKit.js` | `{ event_label: <format>, event_id }` | "Download PNG". |
| `share_card_native_share` | `ShareKit.js` | `{ event_label: <format> \| "instagram", event_id }` | Phone share sheet with the PNG attached (`navigator.share({files})`) completed. |
| `share_card_copy_caption` | `ShareKit.js` | `{ event_label: <voice>, event_id }` | Caption copied. |
| `share_card_share` | `ShareKit.js` | `{ event_label: "linkedin_post" \| "linkedin_link" \| "instagram" \| "facebook" \| "threads" \| "x" \| "whatsapp" \| "email" \| "copy_link", event_id, voice }` | A platform button/link. `linkedin_post`/`threads` = composer prefill (image attached by hand); `instagram` = caption copied + phone share sheet with the PNG (also fires `share_card_native_share` with label `instagram`) or instagram.com + instructions; `linkedin_link`/`facebook` = link share (unfurls the card). |
| `share_card_band_click` | `components/ShareCard/RosterShareBand.js` | `{ event_label: <type>, event_id, page: "hackathon_event" }` | "Get your share card →" on the event page's roster band. |
| `share_card_promo_click` | `components/ShareCard/ShareCardPromo.js`, `pages/mentor/index.js` | `{ event_label: <type>, event_id, page: "<type>_application" \| "mentor_dashboard" }` | The "you're in — share the news" promo beside the check-in QR, or the `/mentor` card link. |

### Hacker application lock + auto-approve (`/hack/[event_id]/hacker-application`, Nov 2026)

Fire via `trackEvent({ action, params })` with `page: "hacker_application"` and `event_id`.

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `hacker_app_unlocked` | `pages/hack/[event_id]/hacker-application.js` | `{ event_label: "locked" \| "event_ended", event_id }` | The organizer-shared access code (`constraints.application_hacker_enabled_code`) unlocked a locked or ended form. |
| `hacker_app_auto_approved` | same page | `{ event_label: "approved" \| "waitlisted", event_id }` | Success screen after a submit the backend auto-decided (`hacker_auto_approve` on): straight onto the roster, or waitlisted at `hacker_capacity`. Not fired for manually approved hackers who update. |

### Event volunteer guide (`/about/volunteers`, Nov 2026)

The volunteer counterpart of `/about/mentors` + `/about/judges`. One action, `click_volunteers`, fired via `trackEvent({ action, params })`; `button` says what was clicked.

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `click_volunteers` | `pages/about/volunteers/index.js` | `{ button: "find_events_hero" \| "checkin_guide_hero" \| "volunteer_apply_upcoming" \| "event_details" \| "all_hackathons" \| "explore_roles" \| "cta_hackathons" \| "cta_all_roles" \| "cta_jobs", event_id? }` | Hero CTAs, the upcoming-events cards (`event_id` set), and the closing CTA band. |
| `click_volunteers` | `components/About/Volunteering/VolunteerChecklist.js` | `{ button: "checklist_toggle", item: <checklist item id> }` / `{ button: "checklist_reset" }` | The before/during/after checklist (ticks persist in `localStorage["ohack.volunteerChecklist.v1"]`, never sent to the server). |

### Judging (Oct 2026)

Judge-side events fire via `trackEvent({ action, params })` from the refined judge dashboard; admin events via `trackStructuredEvent(EventCategory.ADMIN, …)`.

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `judge_dash_start` | `pages/judge/index.js` | `{ event_label: <event_id>, page: "judge_dashboard" }` | "Open judging" on a hackathon card (pre-existing event, kept). |
| `judge_inline_adjust_open` | `pages/judge/[event_id].js` | `{ event_id, round, page: "judge_event" }` | Judge pressed "Adjust scores" on an already-scored team card (editor opened; nothing saved yet). |
| `judge_inline_adjust_saved` | `pages/judge/[event_id].js` | `{ event_id, round, page: "judge_event" }` | Inline "Save changes" succeeded (`POST /api/judge/score` re-submit). Ratio to `_open` = how often judges actually change their mind after a demo. |
| `judge_score_submitted` | `pages/judge/[event_id]/team/[team_id].js` | `{ event_id, round, event_label: "submit" \| "update", page: "judge_team" }` | Full scoring page submit succeeded; `update` = re-submitting an already-submitted score. |

### Judging schedule (`/hack/[event_id]/judging`, Nov 2026, `event_category: "engagement"`)

All fire from `components/JudgingSchedule/JudgingSchedule.js` with `{ event_category: "engagement", event_label: <event_id> }`.

| Event Name | Extra parameters | Notes |
|------------|------------------|-------|
| `judging_schedule_view` | `{ state: ready\|unpublished\|empty\|unavailable }` | Once per page visit, after the schedule state resolves. `unavailable` also covers a 404 from an older backend. |
| `judging_schedule_team_click` | — | A team name (panel table or "not on a panel yet" list) was clicked. |
| `judging_schedule_video_play` | — | A demo thumbnail opened the page-level video dialog. |
| `judging_schedule_video_present` | — | The video dialog entered Present (full-screen) mode via the button or the F key. |
| `judging_schedule_print` | — | "Print" pressed (`window.print()`). |
| `judging_schedule_search` | — | Debounced 1.5 s after typing in "Find your team". The query text is never sent. |

### Admin (`event_category: "admin"`)

| Event Name | Source | Parameters | Notes |
|------------|--------|------------|-------|
| `admin_deadline_reminder_sent` | `admin/hackathon-edit/sections/DeadlinesSection.js` | `{ event_category: "admin", event_label: <event_id>, value: <hours_before 24\|6\|1> }` | Manual "Send reminder now" (the hourly cron path is server-side and untracked). |
| `admin_peer_vote_void_ballot` | `admin/PeerVoteResults.js` | `{ event_category: "admin", event_label: <event_id> }` | A ballot was voided. |
| `admin_peer_vote_publish` | `admin/PeerVoteResults.js` | `{ event_category: "admin", event_label: <event_id> }` | Hackers' Choice published (award appended + public summary written). |
| `admin_judging_lock` / `admin_judging_unlock` | `admin/judging/JudgeProgressPanel.js` | `{ event_category: "admin", event_label: "round1" \| "round2", event_id }` | Scoring for a round locked/unlocked from the Round 1 / Round 2 admin tabs (`POST /api/judge/admin/locks/<event>/<round>`). |
| `admin_hacker_auto_approve_toggle` | `admin/hackathon-edit/sections/ParticipantsSection.js` | `{ event_category: "admin", event_label: "on" \| "off", event_id }` | "Auto-approve hacker applications" switch in the Participants section's Roster & capacity card. |
| `admin_judging_schedule_publish` | `admin/hackathon-edit/sections/JudgingSection.js` | `{ event_category: "admin", event_label: <event_id>, value: 1\|0 }` | "Publish the judging schedule" switch flipped on (1) / off (0) — writes `constraints.judging_schedule_published` (autosave). |
| `admin_submissions_csv_export` | `admin/TeamManagement.js` | `{ event_category: "admin", event_label: <event_id> }` | "Export submissions CSV" download. |
| `admin_checkin_reset` | `admin/checkin/CheckInWorkbench.js` | `{ event_category: "admin", event_label: <volunteer_type>, value: <people reset>, event_id }` | "Reset check-ins…" confirmed in the Check-in section (full admins only). |
| `admin_giveaway_save` | `admin/giveaways/SetupTab.js` | `{ event_category: "admin", event_label: <giveaway_id>, value: <prize count> }` | Setup tab Save on `/admin/giveaways`. The table export there reports `admin_csv_export` with `event_label: "giveaway_entries"`. |
| `admin_giveaway_draw_start` | `admin/giveaways/DrawTab.js` | `{ event_category: "admin", event_label: <giveaway_id>, value: <people with entries> }` | "Start the draw" — seed stored, entries locked. |
| `admin_giveaway_winner_confirmed` | `admin/giveaways/DrawStage.js` | `{ event_category: "admin", event_label: <giveaway_id>, value: <attempt> }` | "They're here" recorded a winner (`attempt` = how many "not here" redraws came first). |
| `admin_giveaway_redraw` | `admin/giveaways/DrawStage.js` | `{ event_category: "admin", event_label: <giveaway_id>, value: <attempt> }` | "Not here — draw again". |
| `admin_giveaway_draw_finish` | `admin/giveaways/DrawStage.js` | `{ event_category: "admin", event_label: <giveaway_id>, value: <winners> }` | Last slot settled; giveaway marked `drawn`. Winner exports report `admin_csv_export` with `event_label: "giveaway_winners"`. |
| `admin_slack_status_refresh` | `admin/volunteer/VolunteerWorkbench.js` | `{ event_category: "admin", event_label: "<type>_toolbar" \| "<type>_invite_dialog", value: <people newly matched>, event_id }` | Re-check of who has joined Slack since applying (toolbar "Slack" sync button, or automatically when the Slack invite dialog opens). Fired on success only. |
| `admin_csv_export` | `admin/ExportCsvButton.js`, `admin/volunteer/VolunteerExportDialog.js`, `admin/JudgingResults.js` | `{ event_category: "admin", event_label: <table>, value: <row count>, event_id }` — the volunteer dialog adds `{ roster: all\|yes\|no, statuses: "all" \| "a\|b", columns: all\|essentials, kept_view_filters }` | Any "Download CSV" on `/admin/hackathons/<event>`: `event_label` names the table (`volunteer_<type>`, `teams`, `team_assignments_*`, `judging_round1_*`, `judging_round2_results`, `judging_round1_progress`, `judging_round2_progress`, `peer_vote_*`, `checkin_people`, `nonprofits`, `schedule_countdowns`, `meals`, `links`). |
| `admin_volunteer_emails_copied` | `admin/volunteer/VolunteerExportDialog.js` | `{ event_category: "admin", event_label: volunteer_<type>, value: <emails copied>, event_id, roster, statuses, kept_view_filters, clipboard: ok\|manual }` | "Copy emails" on the Volunteer section (Slack-invite paste list). `manual` = clipboard API blocked, text selected for ⌘C. |

## Business Intelligence Applications

### User Acquisition Optimization
- Track which pages/CTAs drive the most signups
- Identify where in the funnel users drop off
- Optimize high-performing entry points

### Content Strategy
- Use FAQ interaction data to create targeted content
- Track which projects receive most views/interest
- Identify topics users search for but can't find

### Conversion Funnel Analysis
- Measure donation link clicks to actual donations
- Track hackathon request form completion rates
- Monitor nonprofit application conversion

### Revenue Opportunity Identification
- Profile budget data from hackathon requests
- Track sponsorship interest indicators
- Monitor engagement with specific nonprofit projects

### User Segmentation
- Associate events with user identities
- Track different behavior patterns by user role
- Compare engagement metrics across segments

## Implementation Improvement Opportunities

1. Standardize event naming conventions for better analysis
2. Implement enhanced user journey tracking
3. Add scroll depth tracking for long-form content
4. Track time spent on critical pages
5. Set up goal funnels for key conversion paths

## Google Analytics Dashboard Recommendations

Create custom reports for:
1. Volunteer conversion funnel
2. Nonprofit engagement metrics
3. Hackathon request analysis
4. Revenue opportunity tracking
5. User segmentation by behavior

## How to Use This Data

1. **Monthly Metrics Review**:
   - Track growth in community signups
   - Monitor conversion rates for key actions
   - Identify top-performing content and features

2. **Quarterly Business Planning**:
   - Use hackathon request data to forecast demand
   - Analyze project engagement for resource allocation
   - Review dropout points in user journeys

3. **Continuous Improvement**:
   - A/B test different CTAs based on click data
   - Enhance FAQ based on most viewed questions
   - Optimize forms with highest abandonment rates

4. **Revenue Generation**:
   - Target sponsorship opportunities based on engagement data
   - Develop premium features around most-used functionality
   - Create corporate partnership packages informed by budget data