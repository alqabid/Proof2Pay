export interface WorkFieldOption {
  field: string
  category: string
  suggestedSkills: string[]
}

/**
 * Broad African work & profession directory so prefix typing ("mo" -> Modeling,
 * Mobile App Developer, Motion Graphics, etc.) matches any kind of work.
 */
export const WORK_FIELDS: WorkFieldOption[] = [
  // M
  { field: 'Modeling & Fashion', category: 'Creative & Media', suggestedSkills: ['Runway Modeling', 'Commercial Shoots', 'Posing & Styling', 'Brand Campaigns'] },
  { field: '3D Modeling & Rendering', category: 'Graphic Design & Creative', suggestedSkills: ['Blender', '3D Modeling', 'Product Visualization', 'Textures'] },
  { field: 'Mobile App Developer', category: 'Technology & Software', suggestedSkills: ['Flutter', 'React Native', 'TypeScript', 'REST APIs', 'Mobile Money'] },
  { field: 'Motion Graphics Designer', category: 'Graphic Design & Creative', suggestedSkills: ['After Effects', 'Premiere Pro', '2D Animation', 'Social Reels'] },
  { field: 'Makeup Artist & Beauty', category: 'Creative & Media', suggestedSkills: ['Editorial Makeup', 'Bridal Styling', 'Product Shoots', 'Skincare Prep'] },
  { field: 'Music Producer & Sound Designer', category: 'Creative & Media', suggestedSkills: ['Audio Mixing', 'Jingles', 'Podcast Editing', 'Sound Design'] },

  // S
  { field: 'Software Engineer', category: 'Technology & Software', suggestedSkills: ['React', 'TypeScript', 'Python', 'FastAPI', 'SQL', 'Git'] },
  { field: 'Social Media Manager', category: 'Digital Marketing', suggestedSkills: ['Instagram Marketing', 'TikTok Reels', 'Content Calendar', 'Community Management'] },
  { field: 'SEO & Search Specialist', category: 'Digital Marketing', suggestedSkills: ['Technical SEO', 'Keyword Research', 'Google Analytics', 'Copywriting'] },
  { field: 'Sales & Business Development', category: 'Business & Professional', suggestedSkills: ['B2B Outreach', 'CRM', 'Pitch Decks', 'Lead Generation'] },

  // G / D
  { field: 'Graphic Designer', category: 'Graphic Design & Creative', suggestedSkills: ['Figma', 'Canva', 'Adobe Illustrator', 'Adobe Photoshop', 'Brand Identity'] },
  { field: 'Digital Marketer', category: 'Digital Marketing', suggestedSkills: ['Meta Ads', 'Google Ads', 'Funnel Strategy', 'Copywriting', 'Analytics'] },
  { field: 'Data Analyst', category: 'Business & Professional', suggestedSkills: ['Excel', 'SQL', 'Power BI', 'Python', 'Data Visualization'] },
  { field: 'DevOps & Cloud Engineer', category: 'Technology & Software', suggestedSkills: ['Docker', 'Linux', 'CI/CD', 'AWS', 'GCP'] },

  // F / W / U
  { field: 'Full-Stack Web Developer', category: 'Technology & Software', suggestedSkills: ['React', 'Node.js', 'Python', 'PostgreSQL', 'Tailwind CSS'] },
  { field: 'Frontend React Developer', category: 'Technology & Software', suggestedSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Responsive UI'] },
  { field: 'Fashion Designer & Tailoring', category: 'Creative & Media', suggestedSkills: ['Pattern Making', 'Lookbooks', 'Custom Tailoring', 'Styling'] },
  { field: 'UI/UX Designer', category: 'Graphic Design & Creative', suggestedSkills: ['Figma', 'Wireframing', 'User Research', 'Design Systems'] },
  { field: 'Web Designer', category: 'Graphic Design & Creative', suggestedSkills: ['Figma', 'Responsive Design', 'Landing Pages', 'Webflow'] },
  { field: 'Writer & Copywriter', category: 'Writing & Communication', suggestedSkills: ['Brand Copywriting', 'Blog Articles', 'Product Descriptions', 'Editing'] },

  // B / C / P / V
  { field: 'Backend Python Developer', category: 'Technology & Software', suggestedSkills: ['Python', 'FastAPI', 'Django', 'PostgreSQL', 'REST APIs'] },
  { field: 'Bookkeeper & Accountant', category: 'Business & Professional', suggestedSkills: ['Bookkeeping', 'QuickBooks', 'Excel', 'Tax Prep', 'Invoicing'] },
  { field: 'Brand Identity Strategist', category: 'Graphic Design & Creative', suggestedSkills: ['Logo Design', 'Brand Guidelines', 'Packaging Design', 'Typography'] },
  { field: 'Content Creator & Influencer', category: 'Digital Marketing', suggestedSkills: ['Short-Form Video', 'UGC', 'Storytelling', 'Photography'] },
  { field: 'Catering & Pastry Production', category: 'Business & Hospitality', suggestedSkills: ['Menu Costing', 'Event Catering', 'Food Packaging', 'Quality Control'] },
  { field: 'Product Photographer', category: 'Graphic Design & Creative', suggestedSkills: ['Product Photography', 'Studio Lighting', 'Lightroom', 'Retouching'] },
  { field: 'Packaging Designer', category: 'Graphic Design & Creative', suggestedSkills: ['Packaging Design', 'Print Prep', 'Adobe Illustrator', 'Mockups'] },
  { field: 'Video Editor & Filmmaker', category: 'Creative & Media', suggestedSkills: ['Premiere Pro', 'CapCut', 'Color Grading', 'Reels & Ads'] },

  // A / E / L / T
  { field: 'Architect & Interior Designer', category: 'Engineering & Design', suggestedSkills: ['AutoCAD', 'SketchUp', '3D Renders', 'Space Planning'] },
  { field: 'Agribusiness & Agritech Advisor', category: 'Business & Professional', suggestedSkills: ['Farm Operations', 'Supply Chain', 'Market Pricing', 'Record Keeping'] },
  { field: 'E-commerce Store Builder', category: 'Technology & Software', suggestedSkills: ['Shopify', 'WooCommerce', 'Paystack', 'WhatsApp Commerce'] },
  { field: 'Event Planner & Coordinator', category: 'Business & Professional', suggestedSkills: ['Vendor Management', 'Budgets', 'Run of Show', 'Branding'] },
  { field: 'Tutor & Academic Mentor', category: 'Education & Training', suggestedSkills: ['Curriculum Prep', 'Online Teaching', 'Exam Coaching', 'Slides'] },
  { field: 'Translation & Localization', category: 'Writing & Communication', suggestedSkills: ['English', 'French', 'Twi', 'Swahili', 'Proofreading'] },
  { field: 'Virtual Assistant & Operations', category: 'Business & Professional', suggestedSkills: ['Scheduling', 'Customer Support', 'WhatsApp Business', 'Spreadsheets'] },
]

/**
 * Prefix-first + keyword matching so typing "mo" surfaces Modeling, Mobile App, Motion Graphics,
 * and typing "mod" narrows straight to Modeling & 3D Modeling.
 */
export function matchWorkFields(query: string): WorkFieldOption[] {
  const q = query.trim().toLowerCase()
  if (!q) return WORK_FIELDS.slice(0, 6)

  const startsWith = WORK_FIELDS.filter(
    (item) =>
      item.field.toLowerCase().startsWith(q) ||
      item.field
        .toLowerCase()
        .split(/[\s/&]+/)
        .some((word) => word.startsWith(q))
  )
  const includes = WORK_FIELDS.filter(
    (item) =>
      !startsWith.includes(item) &&
      (item.field.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.suggestedSkills.some((s) => s.toLowerCase().includes(q)))
  )

  return [...startsWith, ...includes].slice(0, 7)
}
