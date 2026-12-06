import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// 렌더러·장면·카메라·하늘·햇빛을 한곳에서 만듭니다.
// 그래픽 방향: 아스트로봇풍 "반짝이는 장난감 세상"
//   - 주변 반사(환경맵)로 플라스틱 광택
//   - 빛 번짐(bloom)으로 반짝이는 하이라이트
//   - 부드러운 그림자, 따뜻한 오후 햇살
// 라운드마다 setMood() 로 하늘색과 해의 방향을 바꿉니다.

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w; // 항상 가장 뒤에
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 top;
uniform vec3 horizon;
uniform vec3 bottom;
uniform vec3 sunDir;
uniform vec3 sunColor;
varying vec3 vDir;
void main() {
  float h = vDir.y;
  vec3 col = h > 0.0
    ? mix(horizon, top, pow(smoothstep(0.0, 0.75, h), 0.8))
    : mix(horizon, bottom, smoothstep(0.0, -0.25, h));
  float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
  col += sunColor * (pow(s, 600.0) * 2.5 + pow(s, 12.0) * 0.28);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// 휴대폰·저사양에서는 빛 번짐을 끄고 해상도를 낮춥니다.
function isLowEnd() {
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return touch || Math.min(window.innerWidth, window.innerHeight) < 600;
}

export class World {
  constructor(container) {
    this.low = isLowEnd();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.low ? 1.5 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping // 채도를 지켜 주는 색 보정(장난감 같은 선명한 색);
    this.renderer.toneMappingExposure = 1.0;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
    this.camera.position.set(0, 8, 18);

    // 주변 반사: 실내 조명을 흉내 낸 환경맵 → 플라스틱에 부드러운 반짝임.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    // 하늘
    this.skyUniforms = {
      top: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
      bottom: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(1, 0.5, 0.3) },
      sunColor: { value: new THREE.Color(1, 0.9, 0.7) },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    this.sky = sky;
    this.scene.add(sky);

    this.scene.fog = new THREE.Fog(0xffffff, 40, 170);

    // 빛: 하늘빛(반구) + 햇빛(부드러운 그림자)
    this.hemi = new THREE.HemisphereLight(0xbfe3ff, 0x6b5a3a, 0.9);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffe2b8, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.low ? 1024 : 2048, this.low ? 1024 : 2048);
    this.sun.shadow.radius = 8;
    this.sun.shadow.intensity = 0.6; // 그림자를 옅게(파스텔 그림 같은 부드러운 명암)
    this.sun.shadow.blurSamples = 12;
    const sc = this.sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // 후처리: 장면 → 빛 번짐 → 색 보정(톤 매핑) 순서.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.28, 0.5, 1.0); // 기준 1.0: 하늘이 아니라 정말 밝은 것(발광, 햇빛 반사)만 번짐
    this.bloom.enabled = !this.low;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    window.addEventListener('resize', () => this.resize());
  }

  // mood: { top, horizon, bottom, sun:[x,y,z], sunColor, sunIntensity, hemiSky, hemiGround, fog:[near,far], bloom, shadow(그림자 진하기 0~1) }
  setMood(m) {
    this.skyUniforms.top.value.set(m.top);
    this.skyUniforms.horizon.value.set(m.horizon);
    this.skyUniforms.bottom.value.set(m.bottom ?? m.horizon);
    this.skyUniforms.sunColor.value.set(m.sunColor ?? 0xffe2b8);
    const dir = new THREE.Vector3(...m.sun).normalize();
    this.skyUniforms.sunDir.value.copy(dir);
    this.sun.position.copy(dir.clone().multiplyScalar(60));
    this.sun.color.set(m.sunColor ?? 0xffe2b8);
    this.sun.intensity = m.sunIntensity ?? 2.6;
    this.hemi.color.set(m.hemiSky ?? 0xbfe3ff);
    this.hemi.groundColor.set(m.hemiGround ?? 0x6b5a3a);
    this.hemi.intensity = m.hemiIntensity ?? 0.9;
    this.scene.fog.color.set(m.horizon);
    this.scene.fog.near = m.fog?.[0] ?? 40;
    this.scene.fog.far = m.fog?.[1] ?? 170;
    this.renderer.toneMappingExposure = m.exposure ?? 1.0;
    if (m.bloom != null) this.bloom.strength = m.bloom;
    this.sun.shadow.intensity = m.shadow ?? 0.6;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    // 세로 화면(휴대폰)에서는 시야를 넓혀 보스가 잘리지 않게.
    this.camera.fov = w < h ? 68 : 50;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
  }

  render() {
    this.sky.position.copy(this.camera.position);
    this.composer.render();
  }
}
