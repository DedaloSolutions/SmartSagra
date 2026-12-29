import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Setting } from '../user/models';

interface Dictionary {
  [str: string]: string
}

@Injectable({
  providedIn: 'root'
})
export class LanguageService {
  private dict!: { [key: string]: Dictionary };
  private _selectedLanguage!: string;

  constructor(private httpClient: HttpClient) { }

  initializeDictionary = async () => {
    if(this.dict != undefined)
      return;
    
    // Carico il dizionario
    this.dict = await new Promise(
      (resolve, reject) => {
        this.httpClient.get('assets/dict.json', { responseType: 'json' }).subscribe({
          next: (value) => resolve(value as any),
          error: (error) => reject(error)
        });
      }
    );

    // Ottengo il linguaggio selezionato
    const selectedLanguage: string | null = (await Setting.get<string>('language')).value;

    if(selectedLanguage !== null && selectedLanguage in this.dict)
      this._selectedLanguage = selectedLanguage;
    else
      // La prima volta uso la lingua del dispositivo
      this._selectedLanguage = navigator.language.toLowerCase().startsWith('it') ? 'it' : 'en';

    document.documentElement.lang = this._selectedLanguage;
  }


  get possibleLanguages() {
    return Object.keys(this.dict);
  }

  getLanguage() {
    return this._selectedLanguage;
  }

  async setLanguage(value: string) {
    (await Setting.get('language')).set(value);
    this._selectedLanguage = value;
    document.documentElement.lang = value;
  }


  /**
   * Traduce un testo. Le chiavi sono già in inglese: il suo dizionario contiene solo quelle da mostrare in modo diverso
   */
  public get(str: string) {
    return this.dict[this._selectedLanguage][str] === undefined ? str : this.dict[this._selectedLanguage][str];
  }

  /**
   * Scrive un importo secondo le regole della lingua scelta
   */
  formatPrice(value: number): string {
    const options = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

    return (this._selectedLanguage === 'it') ? value.toLocaleString('it-IT', options) + ' €' : '€' + value.toLocaleString('en-GB', options);
  }
}
