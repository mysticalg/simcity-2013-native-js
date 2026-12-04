// Installed 0051d650 / 0051d750. Coefficients are constant term first.
// Preserve the original float stores and pow exponent (a double containing
// rounded float 1/3), not Math.cbrt or a different root ordering.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const EPS=f(1/65536),THIRD=f(1/3),POW_EXPONENT=0.3333333432674408;
function values(a,n){if(!Array.isArray(a)||a.length!==n||!a.every(finite))throw Error('Invalid native polynomial coefficients');return a.map(f);}
export function nativeQuadraticRoots(coefficients){
  const [c,b,a]=values(coefficients,3);
  if(a===0)return b!==0?[f(-f(c/b))]:c===0?[0]:[];
  const d=f(f(b*b)-f(f(a*c)*4));
  if(d===0)return [f(-f(b/f(a*2)))];
  if(d<0)return [];
  const inverse=f(1/f(a*2)),root=f(Math.sqrt(d));
  return [f(f(root-b)*inverse),f(f(-b-root)*inverse)];
}
export function nativeCubicRoots(coefficients,{anglePi,orientedFullTurn,repairKnownDefects=true}={}){
  const [c,b,a,d]=values(coefficients,4);
  if(typeof repairKnownDefects!=='boolean')throw Error('Invalid native polynomial repair option');
  if(d>-EPS&&d<EPS)return nativeQuadraticRoots([c,b,a]);
  if(![anglePi,orientedFullTurn].every(finite)||f(anglePi)<=0||f(orientedFullTurn)<=0)throw Error('Missing native polynomial angle constants');
  const inverse=f(1/d),A=f(a*inverse),B=f(b*inverse),C=f(c*inverse),a2=f(A*A);
  const p=f(f(f(B*3)-a2)*f(1/9)),p3=f(f(p*p)*p),offset=f(A*f(-1/3));
  const q=f(f(f(f(f(A*B)*9)-f(C*27))-f(f(a2*A)*2))*f(1/54)),disc=f(f(q*q)+p3);
  const cube=n=>n<0?f(-f(Math.pow(-n,POW_EXPONENT))):f(Math.pow(n,POW_EXPONENT));
  let roots;
  if(disc>-EPS&&disc<EPS){
    if(q>-EPS&&q<EPS)roots=[offset];
    else{const s=cube(q),twice=f(s*2);roots=[f(twice+offset),f(offset-f(twice*.5))];}
  }else if(disc>0){
    const root=f(Math.sqrt(disc)),first=f(q+root);
    // Original code applies the sign guard to the second pow operand only.
    // Repair the matching first operand as well, avoiding NaN for a valid
    // real cubic root. Compatibility mode exists for source comparisons.
    const s=repairKnownDefects?cube(first):f(Math.pow(first,POW_EXPONENT)),t=cube(f(q-root));
    roots=[f(f(t+s)+offset)];
  }else{
    const ratio=f(q/f(Math.sqrt(f(-p3)))),theta=f(f(Math.acos(ratio))*THIRD),scale=f(f(Math.sqrt(f(-p)))*2);
    roots=[theta,f(f(f(orientedFullTurn)*THIRD)+theta),f(f(f(anglePi)*f(4/3))+theta)].map(t=>f(f(f(Math.cos(t))*scale)+offset));
  }
  if(repairKnownDefects&&!roots.every(finite))throw Error('Nonfinite native polynomial roots');return roots;
}
