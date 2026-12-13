// YouTube Helper
// require utils.js
// require yt-parser
import {ytparser} from './yt-parser';
import * as _ from 'underscore';
import $ from 'jquery';
import {formatHMSS} from './utils/utils';

export class yth {

    /**
     * @param options cf options Youtube
     */
    static getSrc(vid, origin, options) {
        origin = origin || (location.protocol + '//' + location.host + location.pathname);
        const params = $.extend({
            origin: origin, // origin toujours en premier car tout est placé dans ce paramètre
            feature: 'player_embedded',
            html5: true,
            enablejsapi: 1,
            controls: 0,
            modestbranding: 1,
            showinfo: 0,
            rel: 0,
            autoplay: 0,
            disablekb: 1,
            playsinline: 1,
            widgetid: 2
        }, options);
        return 'https://www.youtube.com/embed/' + vid + '?' + $.param(params).replace(/&/g, '&amp;');
    };

    /**
     * Conversion d'une liste de piste en tracklist YouTube
     * @param {[Disc.Track]} tracks
     */
    static getTracklist(tracks) {
        const lines = [];
        tracks.forEach(track => {
            const timecode = yth.getTimecode(track);
            let line = `${timecode} - ${track.title}`;
            if (track.performer) {
                line += ` - ${track.performer}`;
            }
            lines.push(line);
        });
        return lines.join('\n');
    };

    /**
     *
     * @param tracklist {string}
     * @param file {Disc.File}
     * @param [options]
     * @param {boolean} options.artistInTitle comme dans le m3u ?
     * @param {boolean} options.artistBeforeTitle true si l'artiste apparait dans le titre de la chanson
     * @param {boolean} options.containsDuration true si la durée de la piste apparait dans le texte d'entrée
     * @param {boolean} options.durationBeforeTime true si la durée apparait avant le temps de début de la piste
     */
    static setTracklist(tracklist, file, options?) {
        // TODO : clear file.tracks
        const lines = tracklist.split(/\r?\n/);
        const cueTracks = ytparser.parseTracks(lines, options);
        file.removeTracks();
        cueTracks.forEach(cueTrack => {
            const track = file.newTrack();
            _.extend(track, cueTrack);
        });
    };

    /**
     * Conversion d'une liste de piste en tracklist YouTube
     * @param {Disc.Track} track
     */
    static getTimecode(track) {
        return formatHMSS(track.startSeconds);
    };

}

export function getYouTubeStartSeconds(time: number, multiTrack: boolean): number {
    let start = multiTrack ? Math.floor(time) : time; // YouTube n'accèpte que des entiers, on met undefined si !multitrack et pas de time

    // Youtube ne redémarre pas à 0 si on lui indique exactement 0
    if (multiTrack && !start) {
        start = 0.001; // FIXME : OK  alors que YouTube n'accèpte que des entiers ?
    }

    return start;
}

export function getYouTubeEndSeconds(time: number, multiTrack: boolean): number {
    return multiTrack && time ? Math.floor(time) : undefined;
}

export const YT_STATES = [
    'ENDED',
    'PLAYING',
    'PAUSED',
    'BUFFERING',
    null,
    'CUED',
];


export function getVideoIdFromUrl(urlString: string): string | undefined {
    if (urlString.match(/:\/\//)) { // URL ?
        const url = new URL(urlString);
        if (url.hostname === 'youtu.be') {
            // Exemple : https://youtu.be/PcXlmQ-52n4?si=IMngg3XUroRED9Ha
            return url.pathname.substring(1);
        } else {
            return url.searchParams.get('v');
        }
    } else {
        return undefined;
    }
}

/**
 * @param idOrUrl
 * @param promptMessage message à afficher si on doit demander d'entrer une valeur pour idOrUrl
 * @param urlParam nom du paramètre contenant l'id à récupérer dans le cas d'une URL passée en argument
 * @return l'id à partir d'un ID ou d'une URL
 */
export function getIdOrUrl(idOrUrl: string, promptMessage: string, urlParam: string) {
    idOrUrl = idOrUrl || prompt(promptMessage);
    if (!idOrUrl) {
        return undefined;
    } else if (idOrUrl.match(/:\/\//)) { // URL ?
        const url = new URL(idOrUrl);
        if (url.hostname === 'youtu.be') {
            // Exemple : https://youtu.be/PcXlmQ-52n4?si=IMngg3XUroRED9Ha
            return url.pathname.substring(1);
        } else {
            return url.searchParams[urlParam];
        }
    } else {
        return idOrUrl;
    }
}
