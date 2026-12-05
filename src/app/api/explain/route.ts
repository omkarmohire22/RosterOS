// Plain-English conflict explanations.
// Uses the Claude API when ANTHROPIC_API_KEY is set; otherwise falls back
// to a deterministic template so the feature always works.
import { NextRequest } from "next/server";

const TEMPLATES: Record<string, string> = {
  NO_COVERAGE:
    "Nobody assigned to this brand-process can work that day: the assigned staff are on leave, weekly off, or the day is a holiday for that brand. A float resource or an off-swap is needed.",
  UNDERSTAFFED:
    "The brand-process has fewer people than its minimum for that day. This usually happens when a minimum override (e.g. weekends need 2) collides with a weekly off.",
  LEAVE_CONFLICT:
    "The roster says this person works that day, but they have approved leave. The entry must be changed; the engine would have picked a float to cover.",
  DOUBLE_BOOKED:
    "The same person is counted twice that day (regular work plus a cover), or a non-float was marked as covering. Covering is reserved for float resources.",
  MISSING_WEEKLY_OFF:
    "The employee's week has no (or more than one) weekly off. Exactly one designated off per week is required.",
  PREFERENCE_VIOLATED:
    "The employee's weekly off landed on a day other than their preferred day. Coverage was prioritised; this is a soft, acceptable trade-off.",
  CONSECUTIVE_DAYS:
    "The employee works more than 6 days in a row because their off day moved between weeks. Soft constraint — worth reviewing.",
  SOLE_RESOURCE_RISK:
    "This brand-process runs 365 days with a single assigned resource. Every weekly off and leave creates a gap that only a float can cover. Structural risk, shown honestly.",
  CALENDAR_VIOLATION:
    "Someone is marked working on a day their brand-process does not operate (weekend or holiday for non-365 calendars).",
};

export async function POST(req: NextRequest) {
  const { issue } = (await req.json()) as {
    issue: { type: string; severity: string; date: string | null; message: string };
  };
  const fallback = `${TEMPLATES[issue.type] ?? "No specific rule found."} (Details: ${issue.message})`;

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ explanation: fallback, source: "template" });

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5",
        max_tokens: 200,
        messages: [
          {
            role: "user",
            content: `Explain this roster scheduling conflict in 2-3 plain-English sentences for an operations manager, and suggest how to resolve it. Type: ${issue.type} (${issue.severity}). Date: ${issue.date ?? "n/a"}. Detail: ${issue.message}`,
          },
        ],
      }),
    });
    const data = await res.json();
    const text = data?.content?.[0]?.text;
    if (text) return Response.json({ explanation: text, source: "claude" });
    return Response.json({ explanation: fallback, source: "template" });
  } catch {
    return Response.json({ explanation: fallback, source: "template" });
  }
}
