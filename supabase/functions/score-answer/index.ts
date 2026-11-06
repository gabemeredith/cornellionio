// Edge function stub: POST { day, promptId, guess } -> { accepted, points, tier, answer }
// TODO(v1):
//  1. Verify the caller's JWT and that the email ends in @cornell.edu.
//  2. Reject if a submission already exists for (user, day, prompt).
//  3. Enforce the 25s window server-side (store prompt-served-at on first fetch).
//  4. Load answers for promptId with the service role, run the same matcher as
//     src/scoring/match.js (share the module), resolve tier with crowd counts.
//  5. Insert submission, increment answers.times_given, return result.
Deno.serve(async (_req) => {
  return new Response(JSON.stringify({ error: 'not implemented' }), {
    status: 501,
    headers: { 'content-type': 'application/json' },
  });
});
