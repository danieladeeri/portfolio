import { getArticles, getEducation, getProjects } from '@/lib/cms'
import { absoluteUrl } from '@/lib/seo'
import { copy, profiles, site, skills } from '@/lib/site'

/** A plain summary of the site for AI tools that look for one (llmstxt.org). Search engines read the pages themselves. */
export async function GET() {
  const [projects, articles, education] = await Promise.all([getProjects(), getArticles(), getEducation()])
  const text = `# ${site.name}

> ${site.description}

${copy.heroBody}

Available worldwide for full-time roles, ongoing work and one-time projects.

## Case studies

${projects.map((p) => `- [${p.title}](${absoluteUrl(`/projects/${p.slug}`)}): ${p.tagline}`).join('\n')}

## Services

${skills.map((s) => `- ${s.title}: ${s.description}`).join('\n')}

## Education and certifications

${education.map((e) => `- ${e.title}, ${e.institution}, ${e.year}`).join('\n')}

## Articles

${articles.map((a) => `- [${a.title}](${absoluteUrl(`/articles/${a.slug}`)}): ${a.excerpt}`).join('\n')}

## Contact and profiles

- [About ${site.name}](${absoluteUrl('/about')})
- [Contact form](${absoluteUrl('/contact')})
- Email: ${site.email}
${profiles.map((p) => `- [${p.name}](${p.href})`).join('\n')}
`
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
