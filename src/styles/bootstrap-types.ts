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
    ;
export type Glyphicon = `glyphicon-${Code}`;
