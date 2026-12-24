import type { ResumeMetadata, ResumeSelectionRecommendation } from '@autoapply/shared-types';

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

const ROLE_SYNONYMS: Record<string, string[]> = {
  cloud: ['aws', 'azure', 'gcp', 'devops', 'kubernetes', 'docker', 'terraform', 'sre'],
  devops: ['cloud', 'ci/cd', 'kubernetes', 'docker', 'jenkins', 'terraform'],
  fullstack: ['full', 'stack', 'react', 'node', 'typescript', 'javascript', 'mongodb'],
  frontend: ['react', 'vue', 'angular', 'css', 'tailwind', 'typescript', 'ui'],
  backend: ['node', 'express', 'java', 'spring', 'python', 'django', 'api', 'microservices'],
  data: ['analytics', 'analyst', 'sql', 'tableau', 'powerbi', 'pandas', 'etl'],
  python: ['django', 'flask', 'fastapi', 'pandas', 'ml', 'scripting'],
};

export function selectBestResume(
  resumes: ResumeMetadata[],
  jobContext: {
    jobTitle?: string;
    pageTitle?: string;
    url?: string;
    bodySnippet?: string;
  }
): ResumeSelectionRecommendation {
  if (resumes.length === 0) {
    return {
      resume: null,
      score: 0,
      reason: 'No resumes available.',
      matchedKeywords: [],
    };
  }

  const combinedJobText = [
    jobContext.jobTitle || '',
    jobContext.pageTitle || '',
    jobContext.url || '',
    jobContext.bodySnippet || '',
  ]
    .join(' ')
    .toLowerCase();

  const jobTokens = new Set(tokenize(combinedJobText));
  const titleLower = (jobContext.jobTitle || jobContext.pageTitle || '').toLowerCase();

  let bestResume: ResumeMetadata = resumes.find((r) => r.isDefault) || resumes[0];
  let bestScore = -1;
  let bestMatched: string[] = [];
  let bestReason = 'Selected your default resume.';

  for (const resume of resumes) {
    let score = resume.isDefault ? 5 : 0;
    const matchedKeywords: string[] = [];

    const categoryLower = resume.category.toLowerCase();
    if (categoryLower && categoryLower !== 'general') {
      if (titleLower.includes(categoryLower)) {
        score += 65;
        matchedKeywords.push(resume.category);
      } else {
        const catTokens = tokenize(categoryLower).filter((t) => t !== 'developer' && t !== 'engineer');
        for (const token of catTokens) {
          if (jobTokens.has(token)) {
            score += 25;
            matchedKeywords.push(token);
          } else if (ROLE_SYNONYMS[token]?.some((syn) => jobTokens.has(syn))) {
            score += 18;
            matchedKeywords.push(token);
          }
        }
      }
    }

    for (const kw of resume.keywords) {
      const kwLower = kw.toLowerCase().trim();
      if (!kwLower) continue;
      if (combinedJobText.includes(kwLower)) {
        score += 18;
        if (!matchedKeywords.includes(kw)) {
          matchedKeywords.push(kw);
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestResume = resume;
      bestMatched = matchedKeywords;
      bestReason =
        matchedKeywords.length > 0
          ? `Matched ${resume.category} (${matchedKeywords.join(', ')})`
          : resume.isDefault
            ? 'No role-specific match found; using default resume.'
            : 'Best available resume.';
    }
  }

  return {
    resume: bestResume,
    score: Math.max(0, bestScore),
    reason: bestReason,
    matchedKeywords: bestMatched,
  };
}
