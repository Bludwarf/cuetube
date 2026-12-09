import {RouterOutlet} from '@angular/router';
import {TestBed, waitForAsync} from '@angular/core/testing';
import {AppComponent} from './app.component';
import {PlayerComponent} from './player/player.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import {BrowserModule} from '@angular/platform-browser';
import {FormsModule} from '@angular/forms';
import {GapiClientService} from './gapi-client.service';
import {SliderComponent} from './slider/slider.component';
import {PlayerCollectionsComponent} from './player-collections/player-collections.component';
import { MatIconModule } from '@angular/material/icon';
import {providers as appProviders} from './app.module';

describe('AppComponent', () => {
  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
    declarations: [AppComponent, PlayerComponent, SliderComponent],
    imports: [
        RouterOutlet,BrowserModule,
        FormsModule,

        MatIconModule, PlayerCollectionsComponent],
    providers: [
        GapiClientService,
        provideHttpClient(withInterceptorsFromDi())
    ]
})
      .compileComponents();
  }));
  it('should create the app', waitForAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.debugElement.componentInstance;
    expect(app).toBeTruthy();
  }));
  it(`should have as title 'app'`, waitForAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.debugElement.componentInstance;
    expect(app.title).toEqual('app');
  }));
  // it('should render title in a h1 tag', waitForAsync(() => {
  //   const fixture = TestBed.createComponent(AppComponent);
  //   fixture.detectChanges();
  //   const compiled = fixture.debugElement.nativeElement;
  //   // Par défaut on charge la liste vide => espace insécable comme titre de la page
  //   expect(compiled.querySelector('h1').textContent).toContain(' ');
  // }));
});
