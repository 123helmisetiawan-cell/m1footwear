"use client";

import { Center, ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Suspense,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type ComponentRef,
  type RefObject,
} from "react";
import * as THREE from "three";

type OrbitControlsInstance = ComponentRef<typeof OrbitControls>;

export interface Product3DCanvasHandle {
  rotateBy: (radians: number) => void;
  zoomBy: (factor: number) => void;
  resetView: () => void;
}

const TINTABLE_MATERIAL_KEYWORDS = [
  "upper",
  "primary",
  "body",
  "leather",
  "suede",
  "accent",
];

function LoadedGlbModel({
  modelUrl,
  accentHex,
  scrollProgressRef,
  manualRotationRef,
  autoRotate,
}: {
  modelUrl: string;
  accentHex?: string | null;
  scrollProgressRef?: RefObject<number>;
  manualRotationRef: RefObject<number>;
  autoRotate: boolean;
}) {
  // useGLTF(url, useDraco=true, useMeshopt=true) mendukung kompresi Draco & Meshopt
  const gltf = useGLTF(modelUrl, true, true);
  const groupRef = useRef<THREE.Group>(null);

  // Clone scene agar pergantian warna/state tidak memutasi cache global useGLTF
  const clonedScene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

  useEffect(() => {
    if (!accentHex) return;
    let targetColor: THREE.Color;
    try {
      targetColor = new THREE.Color(accentHex);
    } catch {
      return;
    }

    clonedScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMaterials = materials.map((mat) => {
        if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
        const nameLower = mat.name.toLowerCase();
        const isTintable = TINTABLE_MATERIAL_KEYWORDS.some((kw) =>
          nameLower.includes(kw)
        );
        if (!isTintable) return mat;
        const clonedMat = mat.clone();
        clonedMat.color.copy(targetColor);
        clonedMat.needsUpdate = true;
        return clonedMat;
      });
      obj.material = Array.isArray(obj.material)
        ? nextMaterials
        : nextMaterials[0]!;
    });
  }, [clonedScene, accentHex]);

  useEffect(() => {
    return () => {
      clonedScene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of materials) {
          if (mat && typeof mat.dispose === "function") {
            mat.dispose();
          }
        }
      });
    };
  }, [clonedScene]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const scrollAngle = (scrollProgressRef?.current ?? 0) * Math.PI * 0.65;
    const targetY = (manualRotationRef.current ?? 0) + scrollAngle;

    if (autoRotate) {
      group.rotation.y += delta * 0.28;
      return;
    }

    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetY, 0.12);
  });

  return (
    <Center>
      <group ref={groupRef} dispose={null}>
        <primitive object={clonedScene} />
      </group>
    </Center>
  );
}

function ControlsBridge({
  controlsRef,
  manualRotationRef,
  handleRef,
}: {
  controlsRef: RefObject<OrbitControlsInstance | null>;
  manualRotationRef: RefObject<number>;
  handleRef?: RefObject<Product3DCanvasHandle | null>;
}) {
  const { camera } = useThree();

  useImperativeHandle(
    handleRef,
    () => ({
      rotateBy: (radians: number) => {
        manualRotationRef.current = (manualRotationRef.current ?? 0) + radians;
      },
      zoomBy: (factor: number) => {
        const controls = controlsRef.current;
        if (!controls) return;
        const dir = new THREE.Vector3().subVectors(camera.position, controls.target);
        const nextLen = THREE.MathUtils.clamp(dir.length() * factor, 1.4, 5.2);
        dir.setLength(nextLen);
        camera.position.copy(controls.target).add(dir);
        controls.update();
      },
      resetView: () => {
        manualRotationRef.current = 0;
        const controls = controlsRef.current;
        camera.position.set(2.1, 1.15, 2.75);
        if (controls) {
          controls.target.set(0, 0, 0);
          controls.update();
        }
      },
    }),
    [camera, controlsRef, manualRotationRef]
  );

  return null;
}

export interface Product3DCanvasProps {
  modelUrl: string;
  accentHex?: string | null;
  autoRotate?: boolean;
  scrollProgressRef?: RefObject<number>;
  handleRef?: RefObject<Product3DCanvasHandle | null>;
  ariaLabel: string;
  onContextLost?: () => void;
}

export default function Product3DCanvas({
  modelUrl,
  accentHex,
  autoRotate = false,
  scrollProgressRef,
  handleRef,
  ariaLabel,
  onContextLost,
}: Product3DCanvasProps) {
  const controlsRef = useRef<OrbitControlsInstance | null>(null);
  const manualRotationRef = useRef<number>(0);

  return (
    <Canvas
      role="img"
      aria-label={ariaLabel}
      dpr={[1, 2]}
      camera={{ position: [2.1, 1.15, 2.75], fov: 35, near: 0.1, far: 100 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        canvas.addEventListener("webglcontextlost", (event) => {
          event.preventDefault();
          onContextLost?.();
        });
      }}
    >
      {/* Pencahayaan studio hangat agar serasi dengan background #F4F1EA */}
      <hemisphereLight args={["#ffffff", "#d8d1c5", 1.1]} />
      <directionalLight position={[4, 6, 4]} intensity={1.8} color="#fffaf0" />
      <directionalLight position={[-4, 3, -2]} intensity={0.65} color="#efeae0" />
      <ambientLight intensity={0.35} />

      <Suspense fallback={null}>
        <LoadedGlbModel
          modelUrl={modelUrl}
          accentHex={accentHex}
          scrollProgressRef={scrollProgressRef}
          manualRotationRef={manualRotationRef}
          autoRotate={autoRotate}
        />
        <ContactShadows
          position={[0, -0.82, 0]}
          opacity={0.35}
          scale={5.5}
          blur={2.2}
          far={3}
          color="#151515"
        />
      </Suspense>

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={1.4}
        maxDistance={5.2}
        minPolarAngle={Math.PI * 0.18}
        maxPolarAngle={Math.PI * 0.52}
      />

      <ControlsBridge
        controlsRef={controlsRef}
        manualRotationRef={manualRotationRef}
        handleRef={handleRef}
      />
    </Canvas>
  );
}
