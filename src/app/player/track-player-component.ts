import {PlayerComponent} from './player-component';

export interface TrackPlayerComponent extends PlayerComponent {

    play(): void;

    pause(): void;

}
