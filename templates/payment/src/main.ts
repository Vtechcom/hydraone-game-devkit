import './styles.css';
import { startApp } from './platform/app.ts';

startApp(document.querySelector<HTMLElement>('#screen')!, document.querySelector<HTMLElement>('#stage')!);
