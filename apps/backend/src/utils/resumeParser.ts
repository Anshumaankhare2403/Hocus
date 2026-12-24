import { createRequire } from 'node:module';
import mammoth from 'mammoth';
import type { ParsedResumePreview, ResumeMimeType } from '@autoapply/shared-types';
import { env } from '../config/env.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
  dataBuffer: Buffer
) => Promise<{ text: string }>;

const KNOWN_SKILLS = [
  'TypeScript', 'JavaScript', 'Python', 'Java', 'Go', 'Rust', 'C++', 'C#', 'SQL',
  'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'Express', 'NestJS', 'Django',
  'FastAPI', 'Spring Boot', 'Tailwind CSS', 'MongoDB', 'PostgreSQL', 'MySQL', 'Redis',
  'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'Git', 'GraphQL',
  'REST API', 'Playwright', 'Vitest', 'Jest', 'CI/CD', 'Linux', 'Pandas', 'PyTorch',
];

const DEGREE_PATTERN =
  /\b(B\.?Tech|B\.?E\.?|B\.?S\.?|B\.?Sc|M\.?Tech|M\.?S\.?|M\.?Sc|MBA|Ph\.?D|Bachelor(?:'s)?|Master(?:'s)?)\b[^\n]{0,80}/i;

async function extractText(buffer: Buffer, mimeType: ResumeMimeType): Promise<string> {
  if (mimeType === 'application/pdf') {
    try {
      const parsed = await pdfParse(buffer);
      return parsed.text || '';
    } catch {
      return buffer.toString('latin1').replace(/[^\x20-\x7E\n]/g, ' ');
    }
  }
  const result = await mammoth.extractRawText({ buffer });
  return result.value || '';
}

function heuristicParse(text: string): ParsedResumePreview {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = text.match(/(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3,5}\)?[-.\s]?)\d{3,5}[-.\s]?\d{3,5}/);
  const linkedinMatch = text.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i);
  const githubMatch = text.match(/https?:\/\/(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i);

  const firstLine = lines[0] || '';
  const nameTokens =
    /^[A-Za-z][A-Za-z .'-]{2,50}$/.test(firstLine) && !firstLine.includes('@')
      ? firstLine.split(/\s+/).filter(Boolean)
      : [];

  const skills = KNOWN_SKILLS.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^A-Za-z0-9])${escaped}(?:$|[^A-Za-z0-9])`, 'i').test(text);
  });

  const education: ParsedResumePreview['education'] = [];
  for (const line of lines) {
    const degMatch = line.match(DEGREE_PATTERN);
    if (degMatch) {
      const yearMatch = line.match(/\b(19\d{2}|20\d{2})\b/);
      const cgpaMatch = line.match(/\b(?:CGPA|GPA)[:\s]*([0-9]+(?:\.[0-9]+)?)\b/i);
      education.push({
        degree: degMatch[1],
        institution: line.replace(degMatch[0], '').replace(/[-,|]+/g, ' ').trim() || undefined,
        graduationYear: yearMatch ? Number(yearMatch[1]) : undefined,
        score: cgpaMatch ? cgpaMatch[1] : undefined,
      });
      if (education.length >= 3) break;
    }
  }

  const experience: ParsedResumePreview['experience'] = [];
  const expHeadingIdx = lines.findIndex((l) => /^(?:work\s+)?experience$/i.test(l));
  if (expHeadingIdx !== -1) {
    for (let i = expHeadingIdx + 1; i < Math.min(lines.length, expHeadingIdx + 12); i++) {
      const line = lines[i];
      if (/^(?:education|skills|projects|certifications)$/i.test(line)) break;
      const dateRange = line.match(/\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?\s*20\d{2})\s*[-–]\s*(Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?\s*20\d{2})/i);
      if (dateRange) {
        experience.push({
          jobTitle: line.replace(dateRange[0], '').trim() || lines[i - 1],
          startDate: dateRange[1].trim(),
          endDate: dateRange[2].trim(),
        });
      }
    }
  }

  return {
    personal: {
      fullName: nameTokens.length >= 2 ? nameTokens.join(' ') : undefined,
      firstName: nameTokens.length >= 2 ? nameTokens[0] : undefined,
      lastName: nameTokens.length >= 2 ? nameTokens.slice(1).join(' ') : undefined,
      email: emailMatch?.[0],
      phone: phoneMatch?.[0]?.trim(),
      linkedinUrl: linkedinMatch?.[0],
      githubUrl: githubMatch?.[0],
    },
    skills,
    education,
    experience,
    extractedAt: new Date().toISOString(),
    parserMethod: 'heuristic',
  };
}

export async function parseResumeBuffer(
  buffer: Buffer,
  mimeType: ResumeMimeType
): Promise<ParsedResumePreview> {
  const text = await extractText(buffer, mimeType);
  const heuristic = heuristicParse(text);

  if (!env.openaiApiKey || text.trim().length < 40) {
    return heuristic;
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Extract structured resume JSON with keys: personal {firstName,lastName,fullName,email,phone,linkedinUrl,githubUrl,portfolioUrl}, skills (string[]), education ([{institution,degree,specialization,graduationYear,score}]), experience ([{companyName,jobTitle,startDate,endDate,jobDescription}]).',
          },
          { role: 'user', content: text.slice(0, 12000) },
        ],
      }),
    });

    if (!response.ok) {
      return heuristic;
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) return heuristic;
    const aiParsed = JSON.parse(content) as Partial<ParsedResumePreview>;

    return {
      personal: { ...heuristic.personal, ...aiParsed.personal },
      skills: Array.isArray(aiParsed.skills) ? aiParsed.skills : heuristic.skills,
      education: Array.isArray(aiParsed.education) ? aiParsed.education : heuristic.education,
      experience: Array.isArray(aiParsed.experience) ? aiParsed.experience : heuristic.experience,
      extractedAt: new Date().toISOString(),
      parserMethod: 'ai',
    };
  } catch {
    return heuristic;
  }
}
