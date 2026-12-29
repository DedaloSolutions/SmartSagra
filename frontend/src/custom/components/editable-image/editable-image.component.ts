import { Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { IonPopover } from '@ionic/angular';
import { LanguageService } from 'src/providers';

@Component({
    selector: 'dedalo-editable-image',
    templateUrl: './editable-image.component.html',
    styleUrls: ['./editable-image.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class EditableImageComponent implements OnDestroy {
  @ViewChild('fileInput') protected fileInput?: ElementRef;
  @ViewChild(IonPopover) protected popover?: IonPopover;
  
  @Input() edit: boolean = false;
  @Input() destroyOnExit: boolean = false;

  @Input() url?: string | null = null;
  @Output() urlChange: EventEmitter<string | null> = new EventEmitter();
  @Input() defaultUrl: string = 'assets/images/avatar.svg';

  @Input() labelOverlay: string = this.language.get('Edit profile picture');
  @Input() showOverlay: boolean = true;

  constructor(public language: LanguageService) { }

  ngOnDestroy() {
    // Se è necessario, rimuovo l'url presente
    if(this.destroyOnExit && this.url != undefined && this.url !== this.defaultUrl)
      URL.revokeObjectURL(this.url);
  }

  
  selectPicture(event: any) {
    // Se non c'è nessun file selezionato
    if(event.target.files.length === 0)
      // Esco dalla funzione
      return;

    // Se era già stata caricata un'immagine temporanea 
    if(this.url != undefined && this.url !== this.defaultUrl)
      // Revoco l'url
      URL.revokeObjectURL(this.url);
    
    // Salvo il file
    const blob = event.target.files[0];

    // Creo un url per la nuova immagine
    this.url = URL.createObjectURL(blob);
    this.urlChange.emit(this.url);

    // Resetto l'input
    if(this.fileInput !== undefined)
      this.fileInput.nativeElement.value = '';
  }

  async removePicture() {
    // Se era già stata caricata un'immagine temporanea
    if(this.url != undefined && this.url !== this.defaultUrl)
      // Revoco l'url
      URL.revokeObjectURL(this.url);

    // Inserisco l'url di default
    this.url = null;
    this.urlChange.emit(null);
  }

  
  showPopover(event: MouseEvent) {
    if(this.edit)
      this.popover?.present(event);
  }
}
