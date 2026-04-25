export const boothConfigs = [
  {
    id: 'booth-article-1',
    label: 'Nexus Edition',
    position: { x: -2.8, y: 0, z: -12 },
    rotation: { y: 0.3 },
    dimensions: { width: 3.2, height: 3.4 },
    style: { accentColor: '#3b82f6' },
    media: { image: { type: 'image', url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80' } },
    metadata: { title: 'Design Thinking', description: 'Design Thinking für Startups: Vom Problem zum MVP.' },
    content: {
      type: 'article',
      title: 'Design Thinking für Startups',
      url: 'https://www.media-lab.de/de/blog/design-thinking-fuer-startups-vom-problem-zum-mvp/'
    }
  },
  {
    id: 'booth-audio-1',
    label: 'Sonic Signal',
    position: { x: 2.8, y: 0, z: -28 },
    rotation: { y: -0.3 },
    dimensions: { width: 3.2, height: 3.4 },
    style: { accentColor: '#8d3dff' },
    content: { type: 'audio', title: 'Sonic Signal', src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' }
  },
  {
    id: 'booth-article-2',
    label: 'Spatial Agency',
    position: { x: -2.8, y: 0, z: -41 },
    rotation: { y: 0.3 },
    dimensions: { width: 3.2, height: 3.4 },
    style: { accentColor: '#ff9c39' },
    media: { image: { type: 'image', url: 'https://images.unsplash.com/photo-1614850523296-62c0af47517c?auto=format&fit=crop&w=1200&q=80' } },
    metadata: { title: 'Problem zum MVP', description: 'Wie man Design Thinking im Startup-Alltag anwendet.' },
    content: {
      type: 'article',
      title: 'Vom Problem zum MVP',
      url: 'https://www.media-lab.de/de/blog/design-thinking-fuer-startups-vom-problem-zum-mvp/'
    }
  },
  {
    id: 'booth-article-3',
    label: 'Nexus System',
    position: { x: 2.8, y: 0, z: -54 },
    rotation: { y: -0.3 },
    dimensions: { width: 3.2, height: 3.4 },
    style: { accentColor: '#06b6d4' },
    media: { image: { type: 'image', url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80' } },
    metadata: { title: 'Emergence Protocol', description: 'System activation and moving image protocols.' },
    content: {
      type: 'article',
      title: 'Emergence Protocol',
      url: 'https://www.media-lab.de/de/blog/design-thinking-fuer-startups-vom-problem-zum-mvp/'
    }
  }
];
