// Single source of truth for all content nodes.
// type: 'article' | 'audio' | 'video'
// shape: sphere (article), icosahedron (audio), monolith/box (video)
export const NODE_CONFIGS = [
  {
    id: 'node-article-1',
    type: 'article',
    label: 'The Liquid Web',
    position: { x: -8, y: 1.5, z: -9 },
    triggerRadius: 3.5,
    color: 0x4488ff,
    emissiveColor: 0x2255cc,
    content: {
      title: 'The Liquid Web',
      body: `
        <p>Information has always sought the path of least resistance. In the earliest days of the web, content flowed through static pages — containers waiting to be opened, doors that only swung one way.</p>
        <p>But the nature of knowledge is spatial. We don't consume ideas sequentially; we wander through them. A concept discovered in a hallway carries more weight than one handed to you at a desk.</p>
        <h3>The Discovery Principle</h3>
        <p>When you find something yourself, it belongs to you in a way that delivered content never can. The act of discovery encodes memory differently — spatially, emotionally, contextually.</p>
        <p>Nexus is built on this principle. Content exists as objects in space. You approach them. They reveal themselves. The sequence is yours to define.</p>
        <h3>What Liquid Means</h3>
        <p>Liquid content is not formless — it is adaptive. It holds its shape until you move toward it. Then it opens. What you do next shapes what comes next. The environment responds to presence, not to clicks.</p>
        <p>This is the architecture of attention: spatial, ambient, and alive.</p>
      `
    }
  },
  {
    id: 'node-audio-1',
    type: 'audio',
    label: 'Signal Drift',
    position: { x: 7, y: 1.5, z: -15 },
    triggerRadius: 3.5,
    color: 0x9933ff,
    emissiveColor: 0x6600bb,
    content: {
      title: 'Signal Drift — Ambient Field Recording',
      // Replace src with any hosted .mp3 / .ogg URL
      src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
      label: 'Ambient · 3:42'
    }
  },
  {
    id: 'node-video-1',
    type: 'video',
    label: 'Emergence Protocol',
    position: { x: -2, y: 1.5, z: -22 },
    triggerRadius: 4,
    color: 0x00ccff,
    emissiveColor: 0x0088aa,
    content: {
      title: 'Emergence Protocol',
      // Replace VIDEO_ID with a real YouTube video ID or use a different embed URL
      src: 'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1'
    }
  }
];
