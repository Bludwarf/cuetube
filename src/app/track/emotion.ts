export class Emotions {
    calm?: boolean;
    happy?: boolean;
    focused?: boolean;
    motivated?: boolean;
    amused?: boolean;
    sad?: boolean;
    anxious?: boolean;
}

export interface Emotion {
    title: string;
    key: keyof Emotions;
    buttonContent: string;
}

export const EMOTIONS: readonly Emotion[] = [
    {
        title: `Calme / Détendu`,
        key: 'calm',
        buttonContent: `😌`,
    },
    {
        title: `Heureux`,
        key: 'happy',
        buttonContent: `🌞`,
    },
    {
        title: `Concentré`,
        key: 'focused',
        buttonContent: `🔍`,
    },
    {
        title: `Motivé`,
        key: 'motivated',
        buttonContent: `🏃`,
    },
    {
        title: `Amusé`,
        key: 'amused',
        buttonContent: `😄`,
    },
    {
        title: `Triste`,
        key: 'sad',
        buttonContent: `😢`,
    },
    {
        title: `Stressé`,
        key: 'anxious',
        buttonContent: `😰`,
    },
];
