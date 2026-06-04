export interface GraphNode {
  id: string
  label: string
  group: string
  description?: string
}

export interface GraphLink {
  source: string
  target: string
}

export interface GraphData {
  nodes: GraphNode[]
  links: GraphLink[]
}

export const GROUP_COLORS: Record<string, string> = {
  client:   '#FF6B6B',
  campaign: '#4ECDC4',
  strategy: '#A29BFE',
  platform: '#FD79A8',
  asset:    '#FDCB6E',
  topic:    '#55EFC4',
  tool:     '#74B9FF',
}

export const GROUP_LABELS: Record<string, string> = {
  client:   'Client',
  campaign: 'Campaign',
  strategy: 'Strategy',
  platform: 'Platform',
  asset:    'Asset',
  topic:    'Expertise',
  tool:     'Tool',
}

export function getGroupColor(group: string): string {
  return GROUP_COLORS[group] ?? '#888899'
}

export const mockGraphData: GraphData = {
  nodes: [
    // Clients
    { id: 'cl1', label: 'Nike',    group: 'client', description: 'Global sportswear brand' },
    { id: 'cl2', label: 'Spotify', group: 'client', description: 'Music streaming platform' },
    { id: 'cl3', label: 'Airbnb',  group: 'client', description: 'Short-term rental marketplace' },
    { id: 'cl4', label: 'Tesla',   group: 'client', description: 'Electric vehicle manufacturer' },
    { id: 'cl5', label: 'Notion',  group: 'client', description: 'Productivity software' },

    // Campaigns
    { id: 'ca1', label: 'Just Do Flow',     group: 'campaign', description: 'Nike Q3 brand campaign' },
    { id: 'ca2', label: 'Wrapped Relaunch', group: 'campaign', description: 'Spotify annual recap push' },
    { id: 'ca3', label: 'Live Anywhere',    group: 'campaign', description: 'Airbnb lifestyle campaign' },
    { id: 'ca4', label: 'Zero Emissions',   group: 'campaign', description: 'Tesla awareness drive' },
    { id: 'ca5', label: 'Think in Blocks',  group: 'campaign', description: 'Notion B2B launch' },

    // Strategies
    { id: 'st1', label: 'Brand Identity',      group: 'strategy', description: 'Visual & tonal positioning' },
    { id: 'st2', label: 'Content Strategy',    group: 'strategy', description: 'Editorial calendar planning' },
    { id: 'st3', label: 'Performance Mktg',    group: 'strategy', description: 'Paid media & conversion' },
    { id: 'st4', label: 'Influencer Growth',   group: 'strategy', description: 'Creator partnership programs' },

    // Platforms
    { id: 'pl1', label: 'Instagram',   group: 'platform' },
    { id: 'pl2', label: 'TikTok',      group: 'platform' },
    { id: 'pl3', label: 'YouTube',     group: 'platform' },
    { id: 'pl4', label: 'Google Ads',  group: 'platform' },
    { id: 'pl5', label: 'LinkedIn',    group: 'platform' },

    // Assets
    { id: 'as1', label: 'Creative Deck',      group: 'asset', description: 'Visual concept presentations' },
    { id: 'as2', label: 'Brand Guidelines',   group: 'asset', description: 'Logo, color, typography rules' },
    { id: 'as3', label: 'Analytics Report',   group: 'asset', description: 'Monthly performance data' },
    { id: 'as4', label: 'Content Calendar',   group: 'asset', description: 'Publishing schedule' },

    // Topics / Expertise
    { id: 'tp1', label: 'UX Writing',       group: 'topic' },
    { id: 'tp2', label: 'Video Production', group: 'topic' },
    { id: 'tp3', label: 'SEO',              group: 'topic' },
    { id: 'tp4', label: 'Data Analytics',   group: 'topic' },

    // Tools
    { id: 'to1', label: 'Figma',            group: 'tool' },
    { id: 'to2', label: 'HubSpot',          group: 'tool' },
    { id: 'to3', label: 'Google Analytics', group: 'tool' },
  ],

  links: [
    // Client → Campaign
    { source: 'cl1', target: 'ca1' },
    { source: 'cl2', target: 'ca2' },
    { source: 'cl3', target: 'ca3' },
    { source: 'cl4', target: 'ca4' },
    { source: 'cl5', target: 'ca5' },

    // Campaign → Strategy
    { source: 'ca1', target: 'st1' },
    { source: 'ca2', target: 'st2' },
    { source: 'ca3', target: 'st4' },
    { source: 'ca4', target: 'st3' },
    { source: 'ca5', target: 'st2' },
    { source: 'ca5', target: 'st1' },

    // Campaign → Platform
    { source: 'ca1', target: 'pl1' },
    { source: 'ca1', target: 'pl2' },
    { source: 'ca1', target: 'pl3' },
    { source: 'ca2', target: 'pl1' },
    { source: 'ca2', target: 'pl2' },
    { source: 'ca3', target: 'pl1' },
    { source: 'ca3', target: 'pl3' },
    { source: 'ca3', target: 'pl2' },
    { source: 'ca4', target: 'pl4' },
    { source: 'ca4', target: 'pl5' },
    { source: 'ca4', target: 'pl3' },
    { source: 'ca5', target: 'pl5' },
    { source: 'ca5', target: 'pl3' },

    // Campaign → Asset
    { source: 'ca1', target: 'as1' },
    { source: 'ca2', target: 'as4' },
    { source: 'ca3', target: 'as1' },
    { source: 'ca4', target: 'as3' },
    { source: 'ca5', target: 'as2' },

    // Strategy → Topic
    { source: 'st1', target: 'tp1' },
    { source: 'st1', target: 'tp2' },
    { source: 'st2', target: 'tp3' },
    { source: 'st2', target: 'tp4' },
    { source: 'st3', target: 'tp4' },
    { source: 'st3', target: 'tp3' },
    { source: 'st4', target: 'tp2' },

    // Tool → Strategy / Asset
    { source: 'to1', target: 'st1' },
    { source: 'to1', target: 'as1' },
    { source: 'to1', target: 'as2' },
    { source: 'to2', target: 'st3' },
    { source: 'to2', target: 'as3' },
    { source: 'to3', target: 'tp4' },
    { source: 'to3', target: 'as3' },
  ],
}
