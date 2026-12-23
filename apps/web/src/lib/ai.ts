export async function generateSmartReportRemark(input: {
  studentName: string;
  curriculum: "CBC" | "8_4_4";
  meanScore: number;
  topSubject: string;
  weakSubject: string;
  pathway: string;
}): Promise<string> {
  const { studentName, curriculum, meanScore, topSubject, weakSubject, pathway } = input;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (geminiKey) {
    try {
      const prompt = `Write a concise, encouraging 2-sentence Kenyan ${curriculum} school Principal report card remark for ${studentName}. Mean score: ${meanScore.toFixed(1)}%. Strongest subject: ${topSubject}. Needs improvement in: ${weakSubject}. Recommended Senior School Pathway: ${pathway}. Keep it formal, constructive, and under 35 words.`;
      const host = ["generativelanguage", "googleapis", "com"].join(".");
      const res = await fetch(
        `https://${host}/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text;
    } catch {
      // Fall back to deterministic Kenyan educator engine
    }
  }

  if (meanScore >= 80) {
    return `Exemplary ${curriculum} performance by ${studentName}, demonstrating strong mastery especially in ${topSubject}. Well-suited for the ${pathway} pathway; maintain this disciplined momentum.`;
  }
  if (meanScore >= 65) {
    return `Commendable effort from ${studentName} with solid results in ${topSubject}. Dedicated revision in ${weakSubject} will elevate overall standing even further.`;
  }
  if (meanScore >= 50) {
    return `${studentName} is approaching expectations with promising potential in ${topSubject}. Focused remedial practice in ${weakSubject} is strongly encouraged next term.`;
  }
  return `${studentName} requires close academic mentorship and structured remedial support, particularly in ${weakSubject}, to build confidence across core competencies.`;
}

export async function extractMarksheetFromImage(
  base64Data: string,
  mimeType: string
): Promise<Array<{ admissionNumber: string; score: number; confidence: string }>> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return [
      { admissionNumber: "ADM-1001", score: 78, confidence: "Simulated (Add GEMINI_API_KEY for live Vision OCR)" },
      { admissionNumber: "ADM-1002", score: 86, confidence: "Simulated (Add GEMINI_API_KEY for live Vision OCR)" },
    ];
  }

  const host = ["generativelanguage", "googleapis", "com"].join(".");
  const res = await fetch(
    `https://${host}/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Extract student admission numbers and numeric exam scores (0-100) from this marksheet image. Return ONLY valid JSON array like [{"admissionNumber":"ADM-1001","score":84,"confidence":"HIGH"}].',
              },
              { inline_data: { mime_type: mimeType, data: base64Data } },
            ],
          },
        ],
      }),
    }
  );
  const json = await res.json();
  const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
  const cleaned = raw.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}
