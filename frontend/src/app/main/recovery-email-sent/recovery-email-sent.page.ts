import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { LanguageService } from 'src/providers';

@Component({
    selector: 'app-recovery-email-sent',
    templateUrl: './recovery-email-sent.page.html',
    styleUrls: ['./recovery-email-sent.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class RecoveryEmailSentPage {

  constructor(public language: LanguageService) { }

}
