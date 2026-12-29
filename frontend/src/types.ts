export type RegionType = 'tamil_nadu' | 'india' | 'international'
export type VerificationType = 'single_source' | 'developing' | 'corroborated'

export interface Article {
  id: string
  title: string
  description?: string | null
  source: string
  source_url: string
  image_url?: string | null
  image_source?: string | null
  image_type?: 'publisher_photo' | 'licensed_editorial_photo' | 'illustrative' | 'placeholder'
  image_verified?: boolean
  image_status?: 'resolved' | 'missing' | 'failed'
  published_at: string
  fetched_at: string
  language: string
  region: RegionType
  district?: string | null
  category: string
  priority_score: number
  is_breaking: boolean
  verification_status: VerificationType
  provider: string
  source_count?: number
}

export interface ProviderStatus {
  provider: string
  status: string
  consecutive_failures: number
  last_success_at?: string | null
  last_error?: string | null
  freshness_note?: string | null
}

export interface BroadcastStats {
  total_articles: number
  new_last_hour: number
  last_sync_at?: string | null
  tn_count: number
  india_count: number
  world_count: number
}

export interface BroadcastSnapshot {
  breaking: Article[]
  featured: Article[]
  ticker: Article[]
  streams: {
    tamil_nadu: Article[]
    india: Article[]
    world: Article[]
    biz_tech: Article[]
  }
  stats: BroadcastStats
  providers: ProviderStatus[]
  generated_at: string
}

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline'
