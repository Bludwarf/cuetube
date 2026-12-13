import {Injectable} from '@angular/core';
import {GoogleApiYouTubeVideoResource} from '../GoogleApiYouTubePatch';
import {HttpClient} from '@angular/common/http';
import {getParameterByName} from '../utils/utils';
import {getIdOrUrl} from '../yt-helper';
import {ytparser} from '../yt-parser';
import {environment} from '../environments/environment-with-dot-env';
import {cueDiscToDisc} from '../app/disc/cue-disc.mapper';
import {Disc} from '../app/disc/disc';

@Injectable({providedIn: 'root'})
export class YouTubeService {
    private loadPromise: Promise<void> | null = null;

    constructor(
        private readonly $http: HttpClient,
    ) {
    }

    public getVideo(videoId: string, GOOGLE_KEY: string): Promise<GoogleApiYouTubeVideoResource> {
        return new Promise((resolve, reject) => {
            // TODO : à mettre dans ytparser plutôt non ?
            this.$http.get<GoogleApiYouTubePageInfo<GoogleApiYouTubeVideoResource>>('https://www.googleapis.com/youtube/v3/videos', {
                params: {
                    key: GOOGLE_KEY,
                    part: 'snippet,contentDetails', // 'contentDetails', // contentDetails => durée
                    id: videoId,
                    maxResults: '1'
                }
            }).toPromise()
                // conversion success(data) -> then(res) {data = res.data}
                // conversion error(data) -> catch(res) {data = res.data}
                .then(res => {
                    // const data = res.data; // AngularJS
                    const data = res; // Angular5
                    if (!data.items || data.items.length !== 1) {
                        return reject(new Error('Items not found for videoId ' + videoId));
                    }
                    resolve(data.items[0]);
                }, resKO => {
                    reject(resKO.data);
                });
        });
    }

    public getPlaylistItems(playlistId: string): Promise<GoogleApiYouTubePlaylistItemResource[]> {
        return new Promise((resolve, reject) => {
            // TODO : à mettre dans ytparser plutôt non ?
            this.$http.get<GoogleApiYouTubePaginationInfo<GoogleApiYouTubePlaylistItemResource>>(
                'https://www.googleapis.com/youtube/v3/playlistItems', {
                    params: {
                        key: environment.googleApiKey,
                        part: 'snippet', // 'contentDetails',
                        playlistId: playlistId,
                        maxResults: '50' // TODO : YouTube n'autorise pas plus que 50
                    }
                }).toPromise()
                // conversion success(data) -> then(res) {data = res.data}
                .then(res => {
                    // const data: any = res.data; // AngularJS
                    const data = res; // Angular5
                    if (data.pageInfo && data.pageInfo.totalResults > data.pageInfo.resultsPerPage) {
                        return reject(new Error('Too much results (> 50)'));
                    }
                    // resolve(data); // AngularJS
                    resolve(data.items); // Angular5
                }, res => {
                    reject(res.data);
                });
        });
    }

    loadApi(): Promise<void> {
        // Déjà chargé globalement (ex: rechargé par une instance précédente)
        if ((<any>window).YT && (<any>window).YT.Player) {
            return Promise.resolve();
        }

        // Chargement déjà en cours : on retourne la MÊME promesse
        // pour TOUTES les instances de composants qui le demandent
        if (this.loadPromise) {
            return this.loadPromise;
        }

        this.loadPromise = new Promise<void>((resolve, reject) => {
            // Timeout de sécurité (ex: 10 secondes) pour éviter d'attendre indéfiniment
            const timeoutId = setTimeout(() => {
                this.loadPromise = null; // reset pour permettre une nouvelle tentative
                reject(new Error('Timeout: API YouTube non chargée après 10s'));
            }, 10000);

            // 3. This function creates an <iframe> (and YouTube player)
            //    after the API code downloads.
            // Appelé automatiquement par l'IFRAME YouTube.
            // Un seul enregistrement du callback global, quelle que soit
            // le nombre d'instances de composants qui ont demandé le chargement
            (<any>window).onYouTubeIframeAPIReady = () => {
                clearTimeout(timeoutId);
                resolve();
            };

            // 2. This code loads the IFrame Player API code asynchronously.
            const tag = document.createElement('script');
            tag.src = 'https://www.youtube.com/iframe_api';
            tag.onerror = () => {
                clearTimeout(timeoutId);
                this.loadPromise = null;
                reject(new Error('Impossible de charger le script YouTube'));
            };

            const firstScriptTag = document.getElementsByTagName('script')[0];
            firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
        });

        return this.loadPromise;
    }

    /**
     * Création d'un nouveau disque à partir d'une vidéo ou d'une playlist YouTube
     * @param url URL de la vidéo/playlist, si vide alors, on demande à l'utilisateur
     */
    async createNewDiscFromVideoOrPlaylist(url?: string): Promise<Disc> {

        url = url || prompt('URL de la vidéo/playlist YouTube');
        const cb = (err: string) => {
            console.log('this.$apply(); createNewDiscFromVideoOrPlaylist');
            if (err) {
                console.error(err);
                alert(err);
            }
        };
        if (!url) {
            return;
        }
        const playlistId = getParameterByName('list', url);
        // const videoId = getVideoIdFromUrl(url);

        // Si la cue n'est pas connue de CueTube/cues
        if (playlistId) {
            return this.createNewDiscFromPlaylist(playlistId, url, cb);
        } else {
            throw new Error(`Non implémenté`);
        }
    }

    private async createNewDiscFromPlaylist(playlistIdOrUrl: string, url: string, cb: (error: string) => any) {
        const playlistId = getIdOrUrl(playlistIdOrUrl, 'Id ou URL de la playlist YouTube', 'list');
        if (!playlistId) {
            return cb('Aucun id de playlist');
        }

        const playlistItems = await this.getPlaylistItems(playlistId);
        const cueDisc = ytparser.newDiscFromPlaylistItems(playlistItems, playlistItems[0].snippet.title);
        cueDisc.src = url;

        return cueDiscToDisc(cueDisc);
    }

}
