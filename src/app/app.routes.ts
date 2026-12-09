import { Routes } from '@angular/router';

import { Home } from './pages/home/home';
import { Items } from './pages/items/items';
import { ItemDetails } from './pages/item-details/item-details';
import { Login } from './pages/login/login';
import { Register } from './pages/register/register';
import { MyRequests } from './pages/my-requests/my-requests';

/** Defines frontend routes, page titles and the lender request view. */
export const routes: Routes = [
  {
    path: '',
    component: Home,
    title: 'Home | BorrowLoop'
  },
  {
    path: 'items',
    component: Items,
    title: 'Browse Items | BorrowLoop'
  },
  {
    path: 'items/:id',
    component: ItemDetails,
    title: 'Item Details | BorrowLoop'
  },
  {
    path: 'list-item',
    loadComponent: () =>
      import('./pages/list-item/list-item').then(module => module.ListItem),
    title: 'Start Lending | BorrowLoop'
  },
  {
    path: 'my-requests',
    component: MyRequests,
    title: 'My Requests | BorrowLoop'
  },
  {
    path: 'incoming-requests',
    component: MyRequests,
    data: { requestRole: 'lender' },
    title: 'Incoming Requests | BorrowLoop'
  },
  {
    path: 'login',
    component: Login,
    title: 'Login | BorrowLoop'
  },
  {
    path: 'register',
    component: Register,
    title: 'Sign Up | BorrowLoop'
  },
  {
    path: '**',
    redirectTo: ''
  }
];