import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RecoveryEmailSentPage } from './recovery-email-sent.page';

describe('RecoveryEmailSentPage', () => {
  let component: RecoveryEmailSentPage;
  let fixture: ComponentFixture<RecoveryEmailSentPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(RecoveryEmailSentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
