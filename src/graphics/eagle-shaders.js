// Both shaders share the same UV convention and pointer displacement.
// Vertex motion keeps the feather outline attached to the relief mesh.
export const vertexShader = /* glsl */ `
      varying vec2 coord;
      uniform float t,breath;
      uniform vec2 aim;
      void main(){
        coord=vec2(uv.x,1.-uv.y);
        vec3 p=position;
        float h=coord.y, edge=abs(coord.x-.51);
        float head=(1.-smoothstep(.50,.91,h))*(1.-smoothstep(.32,.48,edge));
        float sway=sin(t*.72)*.015+sin(t*1.48)*.008;
        float yaw=aim.x*.213+breath*sway;
        float pitch=-aim.y*.136+breath*sin(t*.69)*.024;
        float bend=sin(t*.44)*.013*breath-aim.x*.015;
        float d=p.z-.145;
        vec3 n=p;
        n.x=p.x*cos(yaw)+d*sin(yaw)-bend*p.y;
        n.z=d*cos(yaw)-p.x*sin(yaw)+.145;
        n.y=p.y*cos(pitch)-d*sin(pitch)+bend*p.x;
        n.z+=(.09-p.y)*sin(pitch);
        vec3 finalPos=mix(p,n,head);
        float wind=sin(t*2.3+8.*p.x+13.*h)*.0017+sin(38.*h+p.x*31.-t*1.9)*.0016;
        finalPos.x+=breath*wind*smoothstep(.16,.35,edge)*(1.-smoothstep(.65,.93,h));
        finalPos.y+=breath*(sin(t*1.63)*.0028)*head;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(finalPos,1.);
      }
`;

// The fragment shader locates the eyes in the original eagle photograph.
export const fragmentShader = /* glsl */ `
      varying vec2 coord;
      uniform sampler2D art;
      uniform float t,breath;
      uniform vec2 aim;
      void main(){
        vec2 q=coord;
        float rightEye=step(.51,q.x);
        vec2 center=mix(vec2(.3830,.331),vec2(.6367,.331),rightEye);
        vec2 eye=(q-center)*vec2(1.333,1.);
        float mask=1.-smoothstep(.025,.043,length(eye));
        float blink=1.-smoothstep(.006,.105,abs(mod(t+1.4,6.75)-4.85));
        float f=(2.*rightEye-1.)*eye.x;
        float open=smoothstep(-.007,.001,eye.y+.70*f+.005);
        float ir=mask*open;
        vec2 shift=.004*aim*vec2(.75,1.)+vec2(.0020*sin(t*.9),.0011*cos(t*1.15))*breath;
        q-=shift*ir;
        vec4 c=texture2D(art,vec2(q.x,1.-q.y));
        vec3 color=c.rgb;
        vec3 gleam=vec3(.84,.95,1.)*exp(-length((eye+vec2(.008,.008)-shift*.6)*390.));
        color+=ir*(gleam+.09*vec3(0.,.55,1.)*smoothstep(.011,.03,length(eye)));
        float lids=blink*breath*ir*(1.-smoothstep(-.005,.003,eye.y-.053*blink+.005));
        color=mix(color,vec3(.069,.102,.125)+color*.13,lids);
        color*=1.+.17*(coord.x-.5)*aim.x+.025*sin(t*.7)*breath;
        gl_FragColor=vec4(color,c.a);
      }
`;
