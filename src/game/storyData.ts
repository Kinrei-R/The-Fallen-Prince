import { LevelNarrative } from './types';

export const LEVEL_NARRATIVES: Record<number, LevelNarrative> = {
  1: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'I shattered the Grand Timeline to outrun the Guardian of Fate... and the sea spat me onto this bleeding shore.',
      },
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'wide',
        cue: 'impact',
        text: 'Ahead burns the Chronos Forge of Asura. If I do not tear it down before the hour turns to ash, my own history will erase me.',
      },
    ],
  },
  2: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'Even the stone weeps here. The rain carries the grit of a thousand dead centuries.',
      },
    ],
    shrine: {
      x: 34,
      y: 1.75,
      label: 'Read Kaileena Tablet [Auto]',
      lines: [
        {
          speaker: 'Chronos Inscription',
          title: 'Seal of Empress Kaileena’s Forebears',
          portrait: 'echo',
          camera: 'shrine',
          cue: 'chime',
          text: '“Before the Empress of Time claimed the throne, her predecessors bound living paradoxes beneath Asura’s walls—lest the world fracture.”',
        },
        {
          speaker: 'The Exile',
          title: 'Defier of Fate',
          portrait: 'prince',
          camera: 'prince_closeup',
          text: 'A prison for broken timelines... and I walked straight into its unlocked cage.',
        },
      ],
    },
  },
  3: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'These catacombs smell of burnt bronze and old bone. Someone else bled to guard this vault.',
      },
    ],
    shrine: {
      x: 56,
      y: 1.85,
      label: 'Time-Warden’s Relic',
      lines: [
        {
          speaker: 'Echo of the Time-Warden',
          title: 'Fallen Sentinel',
          portrait: 'echo',
          camera: 'shrine',
          cue: 'impact',
          text: 'Take the Serpent Whip-Blade, wanderer... yet beware what stares back when the sand claims your flesh.',
        },
        {
          speaker: 'Sand-Consumed Vision',
          title: 'Future Reflection',
          portrait: 'wraith',
          camera: 'prince_closeup',
          cue: 'riser',
          text: 'You cannot outrun the hourglass, Prince. Every strike you deal carves away another piece of your soul.',
        },
      ],
    },
  },
  4: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'Shadows breathe behind these tapestries. Somebody has been watching me since the shore.',
      },
    ],
    bossPre: [
      {
        speaker: 'Vespera',
        title: 'Shadow Weaver of Asura',
        portrait: 'vespera',
        camera: 'boss_closeup',
        cue: 'riser',
        text: 'Step lightly, fugitive of Babylon. You reek of severed threads and stolen hours.',
      },
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        text: 'Stand aside, Weaver. I am here for the Architect and the forge tearing my timeline apart.',
      },
      {
        speaker: 'Vespera',
        title: 'Shadow Weaver of Asura',
        portrait: 'vespera',
        camera: 'boss_closeup',
        cue: 'impact',
        text: 'Blind fool! Then bleed upon my loom and learn what the Sands demand!',
      },
    ],
    bossPost: [
      {
        speaker: 'Vespera',
        title: 'Shadow Weaver of Asura',
        portrait: 'vespera',
        camera: 'boss_closeup',
        cue: 'chime',
        text: 'You struck true... yet listen well. Malakor is the anchor of your paradox. If you slay the Architect, you erase yourself from existence.',
      },
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        text: 'Better to burn out choosing my death than kneel as Fate’s slave.',
      },
    ],
  },
  5: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'The heat of the Chronos Forge blisters the air. Here the Architect hammers stolen centuries into iron.',
      },
    ],
    shrine: {
      x: 36,
      y: 2.1,
      label: 'Anvil of Asura',
      lines: [
        {
          speaker: 'The Exile',
          title: 'Defier of Fate',
          portrait: 'prince',
          camera: 'shrine',
          cue: 'impact',
          text: 'The Greatsword of Asura—still white-hot from the crucible! To endure the island’s poison, I must temper my body like obsidian: the Iron Ascetic stance [3].',
        },
      ],
    },
  },
  6: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'High above the caldera, nothing grows in these gardens save ash and rusted brass.',
      },
    ],
    shrine: {
      x: 47,
      y: 7.7,
      label: 'Echo of Past Timelines',
      lines: [
        {
          speaker: 'Echo of the Sands',
          title: 'Memory of Azad',
          portrait: 'echo',
          camera: 'prince_closeup',
          cue: 'riser',
          text: 'You should have died beneath the hourglass. Every breath since has been theft—why keep climbing toward your own execution?',
        },
        {
          speaker: 'The Exile',
          title: 'Defier of Fate',
          portrait: 'prince',
          camera: 'prince_closeup',
          text: 'Because no ghost gets to decide when my story ends.',
        },
      ],
    },
  },
  7: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'The Great Orrery... every turning tooth measures how little time remains before my timeline snaps.',
      },
    ],
    shrine: {
      x: 44,
      y: 2.1,
      label: 'Heart of the Great Orrery',
      lines: [
        {
          speaker: 'Sand Wraith Voice',
          title: 'Corrupted Timeline',
          portrait: 'wraith',
          camera: 'prince_closeup',
          cue: 'impact',
          text: 'The Sand-corruption sinks into your veins! Embrace the Sand Wraith [2]—strike with ruthless fury and siphon life from the fallen, or wither away.',
        },
      ],
    },
  },
  8: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'These Chrono-Daggers hum with raw eternity... wait—the stone behind me is tearing open!',
      },
      {
        speaker: 'Shadow Colossus',
        title: 'Manifestation of Broken Fate',
        portrait: 'colossus',
        camera: 'boss_closeup',
        cue: 'impact',
        text: 'TIME DEBT COLLECTED. NO ESCAPE ACROSS THE RIFT.',
      },
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        text: 'Another beast born from my defiance! Run—and do not look back!',
      },
    ],
  },
  9: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'The sky itself is splitting into golden rifts. Only the Royal Vanguard stands between me and the Spire’s crown.',
      },
    ],
    shrine: {
      x: 52,
      y: 4.45,
      label: 'Fractured Crown Altar',
      lines: [
        {
          speaker: 'Malakor',
          title: 'The Architect of Ash',
          portrait: 'malakor',
          camera: 'wide',
          cue: 'riser',
          text: 'You survived the Colossus, Prince. Ascend to the summit—and witness the price of a man who refuses to die.',
        },
      ],
    },
  },
  10: {
    intro: [
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'riser',
        text: 'At last... the summit of the Astral Spire.',
      },
    ],
    bossPre: [
      {
        speaker: 'Malakor',
        title: 'The Architect of Ash',
        portrait: 'malakor',
        camera: 'boss_closeup',
        cue: 'riser',
        text: 'I forged Asura’s Chronos engine to mend what your arrogance broke. Lay down your blades, and I shall let your memories linger in the dust.',
      },
      {
        speaker: 'The Exile',
        title: 'Defier of Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        text: 'Your forge feeds on the dead and chains the living. Whatever happens when it shatters—I will rewrite my fate by my own hand!',
      },
      {
        speaker: 'Malakor',
        title: 'The Architect of Ash',
        portrait: 'malakor',
        camera: 'boss_closeup',
        cue: 'impact',
        text: 'Then face the crucible of eternity!',
      },
    ],
    bossPhase2: [
      {
        speaker: 'Malakor',
        title: 'The Architect of Ash',
        portrait: 'malakor',
        camera: 'boss_closeup',
        cue: 'impact',
        text: 'You wound a god of brass and ash! Witness the Second Hour—when the Spire burns away your past!',
      },
    ],
    bossPhase3: [
      {
        speaker: 'Malakor',
        title: 'The Architect of Ash',
        portrait: 'malakor',
        camera: 'boss_closeup',
        cue: 'riser',
        text: 'Impossible! Even as your timeline unravels, you still strike forward? Then fall with the Astral Crown!',
      },
    ],
    bossPost: [
      {
        speaker: 'Malakor',
        title: 'The Architect of Ash',
        portrait: 'malakor',
        camera: 'boss_closeup',
        cue: 'chime',
        text: 'The Forge... fractures... Who are you, to write a future the Sands never foresaw...?',
      },
      {
        speaker: 'The Exile',
        title: 'Master of His Own Fate',
        portrait: 'prince',
        camera: 'prince_closeup',
        cue: 'chime',
        text: 'No longer a slave to Fate. The hourglass empties—and a new dawn begins.',
      },
    ],
  },
};
