import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import dictionary from 'src/assets/dict.json';
import { GetPricePipe } from 'src/custom/pipes/get-price/get-price.pipe';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  let language: LanguageService;

  // Usa il dizionario vero
  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [ { provide: HttpClient, useValue: { get: () => of(dictionary) } } ] });
    language = TestBed.inject(LanguageService);
    await language.initializeDictionary();
  });

  it('traduce i testi e lascia invariati quelli sconosciuti', async () => {
    await language.setLanguage('it');
    expect(language.get('Shopping cart')).toBe('Carrello');
    expect(language.get('Lasagne')).toBe('Lasagne');

    await language.setLanguage('en');
    expect(language.get('Shopping cart')).toBe('Shopping cart');
  });

  it('ricorda la lingua scelta e la indica alla pagina', async () => {
    for(const value of [ 'en', 'it' ]) {
      await language.setLanguage(value);
      expect(document.documentElement.lang).toBe(value);

      // Come dopo un nuovo avvio dell'app
      TestBed.resetTestingModule().configureTestingModule({ providers: [ { provide: HttpClient, useValue: { get: () => of(dictionary) } } ] });
      const restarted = TestBed.inject(LanguageService);
      await restarted.initializeDictionary();
      expect(restarted.getLanguage()).toBe(value);
    }
  });

  it('scrive i prezzi secondo la lingua', async () => {
    const pipe = new GetPricePipe(language);

    await language.setLanguage('it');
    expect(pipe.transform(8.5)).toBe('8,50 €');

    await language.setLanguage('en');
    expect(pipe.transform(1234.5)).toBe('€1,234.50');
  });

  it('ha un dizionario completo', () => {
    expect(Object.keys(dictionary).sort()).toEqual([ 'en', 'it' ]);

    for(const [ text, translation ] of Object.entries(dictionary['it']))
      expect(translation.trim().length, text).toBeGreaterThan(0);

    // In inglese ci sono solo eccezioni a testi già tradotti in italiano
    expect(Object.keys(dictionary['en']).filter((text) => !(text in dictionary['it']))).toEqual([]);
  });
});
