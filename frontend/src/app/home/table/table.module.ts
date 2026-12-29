import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { DedaloModule } from 'src/custom/dedalo.module';

import { TablePageRoutingModule } from './table-routing.module';

import { TablePage } from './table.page';
import { BottomSliderComponent } from './components/bottom-slider/bottom-slider.component';
import { ColorPickerComponent } from './components/color-picker/color-picker.component';
import { CheckboxComponent } from './components/checkbox/checkbox.component';

import { AutogrowDirective } from './directives/autogrow/autogrow.directive';
import { HideDirective } from './directives/hide/hide.directive';
import { SwipeDirective } from './directives/swipe/swipe.directive';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    DedaloModule,
    TablePageRoutingModule
  ],
  declarations: [
    TablePage,
    BottomSliderComponent,
    ColorPickerComponent,
    CheckboxComponent,

    AutogrowDirective,
    HideDirective,
    SwipeDirective
  ]
})
export class TablePageModule {}
