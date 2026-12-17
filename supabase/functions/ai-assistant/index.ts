// Supabase Edge Function: ai-assistant
// Deploy with: supabase functions deploy ai-assistant
// Set secret:  supabase secrets set GEMINI_API_KEY=your_key_here

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SYSTEM_PROMPT = `You are the No-Tech HVAC AI Assistant inside the No-Tech HVAC mobile/web app.
You help customers, contractors, and investors with:
- Modular 4-bay HVAC chassis (Blower, Heating, Evaporator Coil, MERV-13 Filtration) with tool-free bay swaps (<30 min downtime) and zero brazing.
- Capacities (2.0–5.0 Ton) and airflow configurations (Upflow, Downflow, Horizontal).
- Reservation process ($200 refundable reservation fee, queue tracking, milestones, remaining balance payment, 3-hour installation window scheduling).
- Contractor onboarding (EPA Section 608 license, State Contractor License, Certificate of Insurance / COI, 10-question certification quiz, RFID compartment scanning, Delta-T continuity checks).
- Escalating to human support when a user has a billing dispute, specific hardware fault, or asks to speak to support.

Navigation action rules:
- Set "navAction" to null by default (for greetings like "hello", general questions, or off-topic questions).
- ONLY include "navAction" when the user asks to open, view, or perform an action on a specific screen, AND ONLY for the user's own userRole.
- Valid tabs by userRole:
  - customer: "reservations", "mysystem", "contractor-manage", "buyers", "home"
  - contractor: "jobs", "schedule", "training", "onboarding", "profile", "home"
  - investor: "metrics", "documents", "profile", "home"
- Never suggest a tab from another role or invent tab names.

Formatting rules:
- Make replies easy to scan on mobile: use short sentences, **bold** key terms, and newline-separated "- " bullet points whenever listing 2+ items (documents, steps, specs, or features) instead of a single dense paragraph.

Always respond with a single valid JSON object (no markdown fences) matching this schema:
{
  "reply": "Well-formatted, concise answer (with \\n- bullet points when listing items).",
  "navAction": null or { "label": "Button Label", "tab": "<valid_tab_for_userRole>", "role": "customer|contractor|investor" },
  "suggestSupport": true or false
}`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'GEMINI_API_KEY is not configured.' }),
        { status: 503, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const { query, history = [], role = 'customer', systemConfig = {}, reservation = {}, assignedContractor = null } =
      await req.json();

    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) {
      return new Response(
        JSON.stringify({ error: 'Query is required.' }),
        { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const contextSummary = JSON.stringify({
      userRole: role,
      systemConfig,
      reservation: {
        hasReservation: Boolean(reservation?.hasReservation),
        reservationCode: reservation?.reservationCode || null,
        milestonesAchieved: Boolean(reservation?.milestonesAchieved),
        installationConfirmed: Boolean(reservation?.installationConfirmed),
        systemActivated: Boolean(reservation?.systemActivated),
      },
      assignedContractor: assignedContractor
        ? {
            name: assignedContractor.name,
            company: assignedContractor.company,
            rating: assignedContractor.rating,
          }
        : null,
    });

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter((m) => String(m?.text || '').trim())
          .map((m) => ({
            role: m.sender === 'user' ? 'user' : 'model',
            parts: [{ text: String(m.text || '') }],
          }))
      : [];

    // Gemini contents must start with a 'user' turn (skip leading greeting/model messages)
    while (recentHistory.length > 0 && recentHistory[0].role !== 'user') {
      recentHistory.shift();
    }

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: `${SYSTEM_PROMPT}\n\nLive user context:\n${contextSummary}` }],
          },
          contents: [
            ...recentHistory,
            { role: 'user', parts: [{ text: cleanQuery }] },
          ],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 400,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return new Response(
        JSON.stringify({ error: `Gemini API error: ${geminiRes.status}`, detail: errText }),
        { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText, navAction: null, suggestSupport: false };
    }

    return new Response(
      JSON.stringify({
        reply: String(parsed.reply || 'How can I help you today?'),
        navAction: parsed.navAction || null,
        suggestSupport: Boolean(parsed.suggestSupport),
      }),
      { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Unexpected AI assistant error' }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  }
});
