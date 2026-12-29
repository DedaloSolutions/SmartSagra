import { Component, ChangeDetectionStrategy } from '@angular/core';
import { LanguageService } from 'src/providers';

const NAMES: { [language: string]: string } = { it: 'Italiano', en: 'English' };

/**
 * Pulsanti per passare alle altre lingue. Ogni lingua è scritta con il proprio nome, per riconoscerla sempre
 */
@Component({
    selector: 'dedalo-language-switch',
    templateUrl: './language-switch.component.html',
    styleUrls: ['./language-switch.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class LanguageSwitchComponent {

  constructor(public language: LanguageService) { }

  get others(): Array<{ code: string, name: string }> {
    return this.language.possibleLanguages.filter((code) => code !== this.language.getLanguage()).map((code) => ({ code, name: NAMES[code] ?? code }));
  }

}
