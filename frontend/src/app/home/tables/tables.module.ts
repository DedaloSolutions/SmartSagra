import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { DedaloModule } from 'src/custom/dedalo.module';

import { TablesPageRoutingModule } from './tables-routing.module';

import { TablesPage } from './tables.page';

import { ContextMenuComponent } from './components/context-menu/context-menu.component';
import { TableComponent } from './components/table/table.component';
import { AddOrderComponent } from './components/add-order/add-order.component';

import { DraggableDirective } from './directives/draggable/draggable.directive';
import { ResizableDirective } from './directives/resizable/resizable.directive';
import { DabounceDirective } from './directives/dabounce/dabounce.directive';
import { UserListComponent } from './components/user-list/user-list.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    TablesPageRoutingModule,
    DedaloModule
  ],
  declarations: [
    TablesPage,

    ContextMenuComponent,
    TableComponent,
    AddOrderComponent,
    UserListComponent,

    DraggableDirective,
    ResizableDirective,
    DabounceDirective
  ]
})
export class TablesPageModule {}
