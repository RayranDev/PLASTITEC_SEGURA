/* Interface state. */
/* Volatile interface state. Nothing here is persisted. */
export const ui={
 tab:'home',edit:null,delId:null,dirty:false,admQ:'',admSt:'all',loginErr:'',
 filter:'Todas',showAll:false,areaSel:0,run:null,
 slideI:0,auto:true,timer:null,
 pvTab:'article',pvQ:0,pvAnswer:null,
 inbox:{state:'idle',items:[],errors:[],fetchedAt:'',src:'Todas',why:''}
};

/* Asks before throwing away a form with unsaved changes. */
export function confirmDiscard(){
 if(ui.dirty&&!window.confirm('Tienes cambios sin guardar. ¿Quieres descartarlos?'))return false;
 ui.dirty=false;
 return true;
}
