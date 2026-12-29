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
    this._selectedLanguage = (selectedLanguage === null) ? Object.keys(this.dict)[0] : selectedLanguage;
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
  }


  public get(str: string) {
    return this.dict[this._selectedLanguage][str] === undefined ? str : this.dict[this._selectedLanguage][str];
  }
}
