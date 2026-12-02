import en from './en.js';
import tr from './tr.js';

const messages={en,tr};

export function translate(locale, key, values={}) {
  const dictionary=messages[locale] || en;
  const message=Object.hasOwn(dictionary,key) ? dictionary[key] : key;
  return message.replace(/\{(\w+)\}/g,(placeholder,name)=>Object.hasOwn(values,name)?String(values[name]):placeholder);
}
