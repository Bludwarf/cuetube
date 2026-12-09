// Cf. fichier CSS "slate"
type Code =
    'chevron-right'
    | 'play'
    | 'play-circle'
    | 'pause'
    | 'refresh'
    | 'repeat'
    | 'step-backward'
    | 'fast-backward'
    | 'backward'
    | 'step-forward'
    | 'fast-forward'
    | 'forward'
    ;
export type Glyphicon = `glyphicon-${Code}`;
