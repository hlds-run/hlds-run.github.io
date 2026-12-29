// The physical key, not the typed character, defines player controls.
// This keeps QWERTY-labelled bindings usable on Cyrillic, AZERTY etc.
// Text input, modifiers, IME handling remain the caller's responsibility.
export function shortcutKey(event){
 const code=event.code||"",shift=!!event.shiftKey;
 if(/^Key[A-Z]$/.test(code))return code.slice(3).toLowerCase();
 if(/^Digit[0-9]$/.test(code))return shift?"":code.slice(5);
 if(/^Numpad[0-9]$/.test(code))return /^[0-9]$/.test(event.key||"")?code.slice(6):(event.key||"").toLowerCase();
 switch(code){
  case "Comma":return shift?"<":",";
  case "Period":return shift?">":".";
  case "BracketLeft":return shift?"{":"[";
  case "BracketRight":return shift?"}":"]";
  case "Slash":return shift?"?":"/";
  case "Equal":return shift?"+":"=";
  case "Minus":return shift?"_":"-";
  case "NumpadAdd":return "+";
  case "NumpadSubtract":return "-";
  case "Space":return " ";
  default:return (event.key||"").toLowerCase();
 }
}
