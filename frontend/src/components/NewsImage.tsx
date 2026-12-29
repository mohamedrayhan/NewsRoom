import { useState, useEffect } from 'react'
import { Globe, Landmark, Radio, Newspaper, CloudRain, Cpu, GraduationCap, ShieldAlert, TrendingUp } from 'lucide-react'
import { Article } from '../types'

interface NewsImageProps {
  article: Article
  className?: string
  priority?: boolean
  compact?: boolean
}

function CategoryGlyph({ category, region, className }: { category: string; region: string; className: string }) {
  switch (category) {
    case 'weather':
      return <CloudRain className={className} />
    case 'technology':
    case 'science':
      return <Cpu className={className} />
    case 'business':
      return <TrendingUp className={className} />
    case 'education':
      return <GraduationCap className={className} />
    case 'crime':
    case 'public_safety':
      return <ShieldAlert className={className} />
    case 'politics':
      return <Landmark className={className} />
    default:
      if (region === 'international') return <Globe className={className} />
      if (region === 'tamil_nadu') return <Radio className={className} />
      return <Newspaper className={className} />
  }
}

function placeholderGradient(region: string, isBreaking: boolean): string {
  if (isBreaking) return 'from-[#3b0b10] via-[#1c0c13] to-[#080b12]'
  if (region === 'tamil_nadu') return 'from-[#0d223b] via-[#0e1929] to-[#080b12]'
  if (region === 'india') return 'from-[#0a2a24] via-[#0d1d24] to-[#080b12]'
  return 'from-[#281f0b] via-[#161822] to-[#080b12]'
}

export function NewsImage({ article, className = '', priority = false, compact = false }: NewsImageProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [article.image_url, article.id])

  const hasValidUrl = Boolean(article.image_url && !failed)

  if (hasValidUrl) {
    return (
      <img
        src={article.image_url!}
        alt={article.title}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    )
  }

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${placeholderGradient(
        article.region,
        article.is_breaking
      )} ${className}`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.06),transparent_60%)]" />
      <CategoryGlyph
        category={article.category}
        region={article.region}
        className={compact ? 'h-4 w-4 text-white/45' : 'h-12 w-12 text-white/35'}
      />
      {!compact && (
        <div className="mt-2.5 text-center">
          <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-white/50">
            {article.district || (article.region === 'tamil_nadu' ? 'TAMIL NADU' : article.region === 'india' ? 'INDIA' : 'WORLD')}
          </span>
          <div className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.2em] text-white/30">
            NEWSROOM 24/7
          </div>
        </div>
      )}
    </div>
  )
}
