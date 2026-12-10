/* Learner progress. It stays in this browser only. */
import{today}from'../lib/util.js';

const PROG_KEY='plastitec-segura-progreso';
export const getProg=()=>{try{return JSON.parse(localStorage.getItem(PROG_KEY))||{}}catch{return {}}};
export const setProg=(ti,commits)=>{try{const p=getProg();p[ti]={commits,date:today()};localStorage.setItem(PROG_KEY,JSON.stringify(p))}catch{}};
