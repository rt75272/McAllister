(() => {
    const DEFAULT_MORPH = { headScale: 1, bodyChonk: 1, earScale: 1, tailScale: 1, eyeScale: 1 };
    function createCoatMaterial(config) {
      const baseColor = new THREE.Color(config.color || "#f97316");

      if (config.mutation === "mut_crystal") {
        return new THREE.MeshPhysicalMaterial({
          color: baseColor,
          roughness: 0.1,
          metalness: 0.1,
          transparent: true,
          opacity: 0.76,
          clearcoat: 1.0
        });
      }
      if (config.mutation === "mut_gold") {
        return new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          roughness: 0.2,
          metalness: 0.88,
          emissive: 0x78350f,
          emissiveIntensity: 0.22
        });
      }
      if (config.mutation === "mut_galaxy") {
        return new THREE.MeshStandardMaterial({
          color: 0x3b0764,
          roughness: 0.35,
          metalness: 0.4,
          emissive: 0x6b21a8,
          emissiveIntensity: 0.48
        });
      }
      if (config.mutation === "mut_aurora") {
        return new THREE.MeshStandardMaterial({
          color: 0x14b8a6, roughness: 0.25, metalness: 0.55,
          emissive: 0x7c3aed, emissiveIntensity: 0.55
        });
      }
      if (config.mutation === "mut_starlight") {
        return new THREE.MeshStandardMaterial({
          color: baseColor,
          roughness: 0.35,
          emissive: 0xfde047,
          emissiveIntensity: 0.28
        });
      }
      return new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.55,
        metalness: 0.05
      });
    }

    function buildFacialFeatures(faceAnchor, config) {
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 });
      const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 });
      const goldStarMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

      const morph = config.morph || DEFAULT_MORPH;
      const eyeScale = morph.eyeScale || 1.0;
      const spreadX = 0.32 * (0.85 + (eyeScale - 0.8) * 0.45);

      // 1. EYES (5 Sims Styles)
      const eyesGroup = new THREE.Group();
      eyesGroup.position.set(0, 0.12, 0);
      faceAnchor.add(eyesGroup);

      const eyeStyle = config.eyeStyle || "button";
      [-spreadX, spreadX].forEach((ex, idx) => {
        const singleEye = new THREE.Group();
        singleEye.position.set(ex, 0, 0);
        singleEye.scale.set(eyeScale, eyeScale, eyeScale);
        eyesGroup.add(singleEye);

        if (eyeStyle === "button") {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 14), darkMat);
          singleEye.add(orb);
          const glint = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), whiteMat);
          glint.position.set(0.04, 0.045, 0.1);
          singleEye.add(glint);
        } else if (eyeStyle === "starry") {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 16), darkMat);
          singleEye.add(orb);
          const bigGlint = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), whiteMat);
          bigGlint.position.set(-0.04, 0.05, 0.12);
          singleEye.add(bigGlint);
          const starGlint = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), goldStarMat);
          starGlint.position.set(0.05, -0.04, 0.13);
          singleEye.add(starGlint);
        } else if (eyeStyle === "sleepy") {
          const lid = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.08), darkMat);
          lid.rotation.z = idx === 0 ? -0.12 : 0.12;
          singleEye.add(lid);
        } else if (eyeStyle === "happy") {
          // Happy ^ ^ arch using torus half
          const arch = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 10, 18, Math.PI), darkMat);
          arch.position.set(0, -0.04, 0.02);
          singleEye.add(arch);
        } else if (eyeStyle === "googly") {
          const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), whiteMat);
          singleEye.add(sclera);
          const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), darkMat);
          pupil.position.set(idx === 0 ? 0.04 : -0.04, idx === 0 ? 0.03 : -0.03, 0.13);
          singleEye.add(pupil);
        }
      });

      // 2. NOSE (4 Sims Styles)
      const noseGroup = new THREE.Group();
      noseGroup.position.set(0, -0.05, 0.04);
      faceAnchor.add(noseGroup);

      const noseStyle = config.noseStyle || "triangle";
      if (noseStyle === "triangle") {
        const tri = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.12, 3), pinkMat);
        tri.rotation.x = Math.PI;
        tri.rotation.y = Math.PI / 6;
        noseGroup.add(tri);
      } else if (noseStyle === "round") {
        const btnNose = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), pinkMat);
        btnNose.scale.set(1.2, 0.9, 0.9);
        noseGroup.add(btnNose);
      } else if (noseStyle === "snout") {
        const bigSnout = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), darkMat);
        bigSnout.scale.set(1.3, 0.9, 1.0);
        bigSnout.position.z = 0.05;
        noseGroup.add(bigSnout);
      } else if (noseStyle === "heart") {
        const lobeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), pinkMat);
        lobeL.position.set(-0.04, 0.02, 0);
        const lobeR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), pinkMat);
        lobeR.position.set(0.04, 0.02, 0);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.11, 4), pinkMat);
        tip.rotation.x = Math.PI;
        tip.position.set(0, -0.03, 0);
        noseGroup.add(lobeL, lobeR, tip);
      }

      // 3. MOUTH (5 Sims Styles)
      const mouthGroup = new THREE.Group();
      mouthGroup.position.set(0, -0.22, 0.02);
      faceAnchor.add(mouthGroup);

      const mouthStyle = config.mouthStyle || "smile";
      if (mouthStyle === "smile") {
        const smileCurve = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.026, 8, 18, Math.PI), darkMat);
        smileCurve.rotation.z = Math.PI;
        smileCurve.position.y = 0.05;
        mouthGroup.add(smileCurve);
      } else if (mouthStyle === "cat3") {
        // :3 double-w curve
        [-0.08, 0.08].forEach((mx) => {
          const loop = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.024, 8, 16, Math.PI), darkMat);
          loop.rotation.z = Math.PI;
          loop.position.set(mx, 0.05, 0);
          mouthGroup.add(loop);
        });
      } else if (mouthStyle === "blep") {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.04), darkMat);
        line.position.y = 0.04;
        const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), pinkMat);
        tongue.scale.set(0.95, 1.35, 0.45);
        tongue.position.set(0.02, -0.04, 0.02);
        mouthGroup.add(line, tongue);
      } else if (mouthStyle === "fang") {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.04), darkMat);
        line.position.y = 0.04;
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), whiteMat);
        fang.rotation.x = Math.PI;
        fang.position.set(0.06, -0.02, 0.02);
        mouthGroup.add(line, fang);
      } else if (mouthStyle === "surprised") {
        const oMouth = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.026, 10, 18), darkMat);
        mouthGroup.add(oMouth);
      }
    }

    function attachWearablesAndMutations(root, bodyAnchor, backAnchor, headAnchor, faceAnchor, config) {
      // 1. HATS (Snapped cleanly to each animal's unique headAnchor)
      if (config.hat === "hat_cap") {
        const capDome = new THREE.Mesh(
          new THREE.SphereGeometry(0.44, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: 0x1f5a64, roughness: 0.4 })
        );
        headAnchor.add(capDome);

        const brim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.4, 0.4, 0.06, 18),
          new THREE.MeshStandardMaterial({ color: 0xd97a2e, roughness: 0.4 })
        );
        brim.position.set(0, 0.02, 0.26);
        brim.scale.set(0.95, 1, 1.15);
        headAnchor.add(brim);
      } else if (config.hat === "hat_wizard") {
        const material = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.35 });
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.07, 20), material);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 20), material);
        cone.position.y = 0.48;
        headAnchor.add(brim, cone);
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
        star.position.set(0, 0.34, 0.3);
        headAnchor.add(star);
      } else if (config.hat === "hat_sprout") {
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.06, 0.42, 10),
          new THREE.MeshStandardMaterial({ color: 0x15803d })
        );
        stem.position.set(0, 0.18, 0);
        headAnchor.add(stem);

        const leafGeo = new THREE.SphereGeometry(0.22, 12, 10);
        leafGeo.scale(1.4, 0.35, 0.7);
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e });

        const leaf1 = new THREE.Mesh(leafGeo, leafMat);
        leaf1.position.set(-0.22, 0.38, 0);
        leaf1.rotation.z = 0.35;
        headAnchor.add(leaf1);

        const leaf2 = new THREE.Mesh(leafGeo, leafMat);
        leaf2.position.set(0.22, 0.38, 0);
        leaf2.rotation.z = -0.35;
        headAnchor.add(leaf2);
      } else if (config.hat === "hat_crown") {
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.78, roughness: 0.22 });
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.24, 16), goldMat);
        ring.position.set(0, 0.12, 0);
        headAnchor.add(ring);

        for (let i = 0; i < 5; i++) {
          const angle = (i / 5) * Math.PI * 2;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 6), goldMat);
          spike.position.set(Math.cos(angle) * 0.32, 0.32, Math.sin(angle) * 0.32);
          headAnchor.add(spike);
        }
      } else if (config.hat === "hat_tophat") {
        const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.06, 20), hatMat);
        brim.position.set(0, 0.03, 0);
        headAnchor.add(brim);

        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.62, 20), hatMat);
        crown.position.set(0, 0.34, 0);
        headAnchor.add(crown);

        const ribbon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.385, 0.385, 0.11, 20),
          new THREE.MeshStandardMaterial({ color: 0xd97a2e })
        );
        ribbon.position.set(0, 0.14, 0);
        headAnchor.add(ribbon);
      } else if (config.hat === "hat_helmet") {
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.4,
          roughness: 0.1
        });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.02, 24, 20), glassMat);
        dome.position.set(0, -0.68, -0.05);
        headAnchor.add(dome);
      }

      // 2. EYEWEAR (Positioned at eye level on faceAnchor)
      if (config.eyes === "eyes_sunspex") {
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
        const lensGeo = new THREE.BoxGeometry(0.34, 0.22, 0.08);
        [-0.32, 0.32].forEach((lx) => {
          const lens = new THREE.Mesh(lensGeo, frameMat);
          lens.position.set(lx, 0.12, 0.08);
          faceAnchor.add(lens);
        });
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.07), frameMat);
        bridge.position.set(0, 0.15, 0.08);
        faceAnchor.add(bridge);
      } else if (config.eyes === "eyes_rainbow") {
        [0xf43f5e, 0xfacc15, 0x22d3ee].forEach((color, index) => {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.14), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25 }));
          stripe.position.set(0, 0.03 + index * 0.09, 0.09);
          faceAnchor.add(stripe);
        });
      } else if (config.eyes === "eyes_visor") {
        const visorMat = new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.6,
          transparent: true,
          opacity: 0.85
        });
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.14), visorMat);
        visor.position.set(0, 0.12, 0.09);
        faceAnchor.add(visor);
      }

      // 3. CLOTHES / BACK GEAR (Snapped to bodyAnchor)
      if (config.body === "body_scarf") {
        const scarfMat = new THREE.MeshStandardMaterial({ color: 0xd97a2e, roughness: 0.65 });
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.14, 12, 24), scarfMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 0.56, 0.14);
        bodyAnchor.add(collar);

        const tailEnd = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.6, 0.12), scarfMat);
        tailEnd.position.set(0.3, 0.22, 0.72);
        tailEnd.rotation.z = -0.15;
        bodyAnchor.add(tailEnd);
      } else if (config.body === "body_vest") {
        const vestMat = new THREE.MeshStandardMaterial({ color: 0x1f5a64, roughness: 0.55 });
        const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 0.82, 22, 1, true), vestMat);
        vest.position.set(0, 0.02, 0);
        bodyAnchor.add(vest);
      } else if (config.body === "body_jetpack") {
        const packMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.3 });
        const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

        [-0.24, 0.24].forEach((tx) => {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.74, 14), packMat);
          tank.position.set(tx, 0.12, -0.78);
          backAnchor.add(tank);

          const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 10), flameMat);
          flame.position.set(tx, -0.4, -0.78);
          flame.rotation.x = Math.PI;
          backAnchor.add(flame);
        });
      } else if (config.body === "body_astronaut") {
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 0.38), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.35 }));
        pack.position.set(0, 0.08, -0.85);
        backAnchor.add(pack);
        const light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.04), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
        light.position.set(0, 0.2, -1.06);
        backAnchor.add(light);
      } else if (config.body === "body_cape") {
        const cape = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 1.3, 0.1),
          new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.7 })
        );
        cape.position.set(0, -0.05, -0.8);
        cape.rotation.x = -0.15;
        backAnchor.add(cape);
      }

      // 4. MUTATION ORBITING STARS
      let auraGroup = null;
      if (config.mutation === "mut_starlight" || config.mutation === "mut_galaxy" || config.mutation === "mut_aurora") {
        auraGroup = new THREE.Group();
        auraGroup.position.set(0, 1.45, 0);
        root.add(auraGroup);

        const starColor = config.mutation === "mut_aurora" ? 0x5eead4 : config.mutation === "mut_galaxy" ? 0xc084fc : 0xfde047;
        const starMat = new THREE.MeshBasicMaterial({ color: starColor });
        const starGeo = new THREE.OctahedronGeometry(0.14, 0);

        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2;
          const star = new THREE.Mesh(starGeo, starMat);
          star.position.set(Math.cos(angle) * 1.5, Math.sin(i * 1.3) * 0.5, Math.sin(angle) * 1.5);
          auraGroup.add(star);
        }
      }

      return auraGroup;
    }

    function createDistinct3DPet(config) {
      const root = new THREE.Group();
      const mainMat = createCoatMaterial(config);
      const bellyMat = new THREE.MeshStandardMaterial({
        color: config.mutation === "mut_gold" ? 0xfef08a : 0xfffbeb,
        roughness: 0.65
      });
      const pinkInnerMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.5 });

      const morph = config.morph || DEFAULT_MORPH;
      const species = config.species || "cat";

      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const headGroup = new THREE.Group();
      const tailGroup = new THREE.Group();
      const earGroup = new THREE.Group();

      const bodyAnchor = new THREE.Group();
      const headAnchor = new THREE.Group();
      const faceAnchor = new THREE.Group();
      const eyesAnchor = new THREE.Group();
      const backAnchor = new THREE.Group();
      faceAnchor.add(eyesAnchor);
      bodyAnchor.add(backAnchor);

      // =====================================================================
      // SPECIES 1: SLEEK SITTING CAT (Tall pear torso, triangular ears, S-tail)
      // =====================================================================
      if (species === "cat") {
        // Sleek upright pear torso
        const torsoGeo = new THREE.CylinderGeometry(0.62, 0.85, 1.45, 22);
        const torso = new THREE.Mesh(torsoGeo, mainMat);
        torso.scale.set(morph.bodyChonk, 1.0, morph.bodyChonk * 0.92);
        torso.position.set(0, 0.85, 0);
        bodyGroup.add(torso);

        // Chest fluff patch
        const chest = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 14), bellyMat);
        chest.scale.set(0.85 * morph.bodyChonk, 1.1, 0.45);
        chest.position.set(0, 0.95, 0.55 * morph.bodyChonk);
        bodyGroup.add(chest);

        // Slender front & back paws
        const frontPawGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.68, 12);
        [-0.32 * morph.bodyChonk, 0.32 * morph.bodyChonk].forEach((px) => {
          const leg = new THREE.Mesh(frontPawGeo, mainMat);
          leg.position.set(px, 0.36, 0.45 * morph.bodyChonk);
          bodyGroup.add(leg);
        });
        const backHaunchGeo = new THREE.SphereGeometry(0.32, 14, 14);
        [-0.58 * morph.bodyChonk, 0.58 * morph.bodyChonk].forEach((px) => {
          const haunch = new THREE.Mesh(backHaunchGeo, mainMat);
          haunch.position.set(px, 0.32, -0.15);
          bodyGroup.add(haunch);
        });

        // Cat Head
        headGroup.position.set(0, 1.92, 0.1);
        headGroup.scale.set(morph.headScale, morph.headScale, morph.headScale);
        bodyGroup.add(headGroup);

        const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.76, 22, 18), mainMat);
        headMesh.scale.set(1.12, 0.94, 0.98);
        headGroup.add(headMesh);

        // Sculpted Triangular Ears with Inner Pink Triangles
        earGroup.scale.set(morph.earScale, morph.earScale, morph.earScale);
        headGroup.add(earGroup);

        [-0.5, 0.5].forEach((ex, idx) => {
          const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.66, 4), mainMat);
          outerEar.position.set(ex, 0.82, 0.04);
          outerEar.rotation.z = idx === 0 ? 0.28 : -0.28;
          earGroup.add(outerEar);

          const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), pinkInnerMat);
          innerEar.position.set(ex * 0.98, 0.78, 0.12);
          innerEar.rotation.z = idx === 0 ? 0.28 : -0.28;
          earGroup.add(innerEar);
        });

        // Long Curved S-Shaped Cat Tail
        tailGroup.position.set(0, 0.45, -0.75 * morph.bodyChonk);
        tailGroup.scale.set(1, morph.tailScale, morph.tailScale);
        bodyGroup.add(tailGroup);

        const tailCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.45, -0.45),
          new THREE.Vector3(0.18, 1.05, -0.35),
          new THREE.Vector3(-0.12, 1.55, -0.6)
        ]);
        const tailTube = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, 0.11, 10, false), mainMat);
        tailGroup.add(tailTube);

        bodyAnchor.position.set(0, 0.95, 0);
        bodyGroup.add(bodyAnchor);
        headAnchor.position.set(0, 0.72, 0.04);
        headGroup.add(headAnchor);
        faceAnchor.position.set(0, 0.02, 0.75);
        headGroup.add(faceAnchor);
      }

      // =====================================================================
      // SPECIES 2: PLAYFUL FOUR-LEGGED DOG (Horizontal barrel torso, floppy ears, snout)
      // =====================================================================
      else if (species === "dog") {
        // Horizontal puppy torso
        const torsoGeo = new THREE.CylinderGeometry(0.68, 0.72, 1.55, 22);
        const torso = new THREE.Mesh(torsoGeo, mainMat);
        torso.rotation.x = Math.PI / 2;
        torso.scale.set(morph.bodyChonk, 1.0, morph.bodyChonk * 0.95);
        torso.position.set(0, 0.88, -0.05);
        bodyGroup.add(torso);

        // Rounded chest & rump caps
        const chestCap = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 16), mainMat);
        chestCap.scale.set(morph.bodyChonk, morph.bodyChonk * 0.95, 0.8);
        chestCap.position.set(0, 0.88, 0.68);
        bodyGroup.add(chestCap);

        const rumpCap = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 16), mainMat);
        rumpCap.scale.set(morph.bodyChonk, morph.bodyChonk * 0.95, 0.8);
        rumpCap.position.set(0, 0.88, -0.78);
        bodyGroup.add(rumpCap);

        // 4 Chunky Puppy Legs
        const legGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.65, 14);
        const legCoords = [
          [-0.46 * morph.bodyChonk, 0.34, 0.55],
          [0.46 * morph.bodyChonk, 0.34, 0.55],
          [-0.46 * morph.bodyChonk, 0.34, -0.58],
          [0.46 * morph.bodyChonk, 0.34, -0.58]
        ];
        legCoords.forEach(([lx, ly, lz]) => {
          const leg = new THREE.Mesh(legGeo, mainMat);
          leg.position.set(lx, ly, lz);
          bodyGroup.add(leg);
        });

        // Dog Head positioned forward
        headGroup.position.set(0, 1.65, 0.72);
        headGroup.scale.set(morph.headScale, morph.headScale, morph.headScale);
        bodyGroup.add(headGroup);

        const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.76, 22, 18), mainMat);
        headMesh.scale.set(1.04, 1.0, 1.05);
        headGroup.add(headMesh);

        // Prominent Rounded Puppy Snout Muzzle
        const snout = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), bellyMat);
        snout.scale.set(1.15, 0.82, 1.15);
        snout.position.set(0, -0.14, 0.68);
        headGroup.add(snout);

        // Broad Floppy Hanging Ears
        earGroup.scale.set(morph.earScale, morph.earScale, morph.earScale);
        headGroup.add(earGroup);

        [-0.78, 0.78].forEach((ex, idx) => {
          const floppy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 16), mainMat);
          floppy.scale.set(0.55, 1.65, 0.95);
          floppy.position.set(ex, -0.05, 0.02);
          floppy.rotation.z = idx === 0 ? 0.22 : -0.22;
          earGroup.add(floppy);
        });

        // Upright Wagging Dog Tail
        tailGroup.position.set(0, 1.15, -1.15);
        tailGroup.scale.set(1, morph.tailScale, morph.tailScale);
        bodyGroup.add(tailGroup);

        const dogTail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 12), mainMat);
        dogTail.position.set(0, 0.35, -0.18);
        dogTail.rotation.x = -0.55;
        tailGroup.add(dogTail);

        bodyAnchor.position.set(0, 0.92, 0.2);
        bodyGroup.add(bodyAnchor);
        headAnchor.position.set(0, 0.74, 0.02);
        headGroup.add(headAnchor);
        faceAnchor.position.set(0, 0.02, 0.78);
        headGroup.add(faceAnchor);
      }

      // =====================================================================
      // SPECIES 3: LOW-SLUNG GECKO LIZARD (Wedge head, dorsal spikes, splayed legs)
      // =====================================================================
      else if (species === "lizard") {
        // Low-slung elongated reptile torso
        const torsoGeo = new THREE.SphereGeometry(0.75, 22, 16);
        torsoGeo.scale(1.05 * morph.bodyChonk, 0.62, 1.85);
        const torso = new THREE.Mesh(torsoGeo, mainMat);
        torso.position.set(0, 0.56, -0.05);
        bodyGroup.add(torso);

        // Dorsal Spine Ridge Spikes along the back
        earGroup.scale.set(morph.earScale, morph.earScale, morph.earScale);
        bodyGroup.add(earGroup);

        const spikeGeo = new THREE.ConeGeometry(0.14, 0.38, 5);
        for (let i = 0; i < 5; i++) {
          const spike = new THREE.Mesh(spikeGeo, pinkInnerMat);
          spike.position.set(0, 1.04 - i * 0.03, 0.45 - i * 0.32);
          spike.rotation.x = -0.25;
          earGroup.add(spike);
        }

        // Splayed Gecko Side Legs
        const legGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.65, 10);
        const splayedCoords = [
          [-0.78 * morph.bodyChonk, 0.32, 0.55, 0.65],
          [0.78 * morph.bodyChonk, 0.32, 0.55, -0.65],
          [-0.78 * morph.bodyChonk, 0.32, -0.65, 0.65],
          [0.78 * morph.bodyChonk, 0.32, -0.65, -0.65]
        ];
        splayedCoords.forEach(([lx, ly, lz, rotZ]) => {
          const leg = new THREE.Mesh(legGeo, mainMat);
          leg.position.set(lx, ly, lz);
          leg.rotation.z = rotZ;
          bodyGroup.add(leg);
        });

        // Wide Wedge-Shaped Reptile Head
        headGroup.position.set(0, 0.96, 1.15);
        headGroup.scale.set(morph.headScale, morph.headScale, morph.headScale);
        bodyGroup.add(headGroup);

        const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.74, 20, 16), mainMat);
        headMesh.scale.set(1.22, 0.78, 1.25);
        headGroup.add(headMesh);

        // Long Sweeping Curved Lizard Tail
        tailGroup.position.set(0, 0.52, -1.25);
        tailGroup.scale.set(morph.tailScale, 1, morph.tailScale);
        bodyGroup.add(tailGroup);

        const lizCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.35, -0.05, -0.65),
          new THREE.Vector3(-0.25, 0.05, -1.35),
          new THREE.Vector3(0.15, 0.18, -1.95)
        ]);
        const lizTail = new THREE.Mesh(new THREE.TubeGeometry(lizCurve, 20, 0.18, 10, false), mainMat);
        tailGroup.add(lizTail);

        bodyAnchor.position.set(0, 0.58, 0.1);
        bodyGroup.add(bodyAnchor);
        headAnchor.position.set(0, 0.56, 0.0);
        headGroup.add(headAnchor);
        faceAnchor.position.set(0, 0.04, 0.88);
        headGroup.add(faceAnchor);
      }

      // =====================================================================
      // SPECIES 4: CHUBBY RABBIT (Round body, very tall spoon ears, cotton puff tail)
      // =====================================================================
      else if (species === "rabbit") {
        // Plump round bunny body
        const torsoGeo = new THREE.SphereGeometry(0.95, 24, 20);
        torsoGeo.scale(1.05 * morph.bodyChonk, 1.12, 1.0 * morph.bodyChonk);
        const torso = new THREE.Mesh(torsoGeo, mainMat);
        torso.position.set(0, 0.95, 0);
        bodyGroup.add(torso);

        // Big Hind Bunny Feet
        const footGeo = new THREE.SphereGeometry(0.32, 14, 12);
        footGeo.scale(0.85, 0.55, 1.65);
        [-0.48 * morph.bodyChonk, 0.48 * morph.bodyChonk].forEach((fx) => {
          const foot = new THREE.Mesh(footGeo, bellyMat);
          foot.position.set(fx, 0.18, 0.45);
          bodyGroup.add(foot);
        });

        // Rabbit Head
        headGroup.position.set(0, 2.02, 0.12);
        headGroup.scale.set(morph.headScale, morph.headScale, morph.headScale);
        bodyGroup.add(headGroup);

        const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.74, 22, 18), mainMat);
        headMesh.scale.set(1.08, 0.96, 1.0);
        headGroup.add(headMesh);

        // Very Tall Upright Spoon-Shaped Bunny Ears
        earGroup.scale.set(morph.earScale, morph.earScale, morph.earScale);
        headGroup.add(earGroup);

        [-0.32, 0.32].forEach((ex, idx) => {
          const outerBunnyEar = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 18), mainMat);
          outerBunnyEar.scale.set(0.75, 2.65, 0.48);
          outerBunnyEar.position.set(ex, 1.18, -0.04);
          outerBunnyEar.rotation.z = idx === 0 ? 0.1 : -0.1;
          earGroup.add(outerBunnyEar);

          const innerBunnyEar = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 14), pinkInnerMat);
          innerBunnyEar.scale.set(0.65, 2.2, 0.35);
          innerBunnyEar.position.set(ex, 1.16, 0.05);
          innerBunnyEar.rotation.z = idx === 0 ? 0.1 : -0.1;
          earGroup.add(innerBunnyEar);
        });

        // Fluffy Round Cotton-Ball Puff Tail
        tailGroup.position.set(0, 0.65, -0.92 * morph.bodyChonk);
        tailGroup.scale.set(morph.tailScale, morph.tailScale, morph.tailScale);
        bodyGroup.add(tailGroup);

        const puffTail = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 16), bellyMat);
        tailGroup.add(puffTail);

        bodyAnchor.position.set(0, 0.95, 0);
        bodyGroup.add(bodyAnchor);
        headAnchor.position.set(0, 0.7, 0.05);
        headGroup.add(headAnchor);
        faceAnchor.position.set(0, 0.0, 0.74);
        headGroup.add(faceAnchor);
      }

      // =====================================================================
      // SPECIES 5: AQUATIC AXOLOTL (Wide flat head, 3 pairs feathery gills, paddle tail)
      // =====================================================================
      else if (species === "axolotl") {
        // Smooth elongated salamander torso
        const torsoGeo = new THREE.CylinderGeometry(0.62, 0.66, 1.45, 22);
        const torso = new THREE.Mesh(torsoGeo, mainMat);
        torso.rotation.x = Math.PI / 2;
        torso.scale.set(morph.bodyChonk, 1.0, morph.bodyChonk * 0.88);
        torso.position.set(0, 0.74, -0.05);
        bodyGroup.add(torso);

        // Short aquatic legs
        const legGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.5, 12);
        const legCoords = [
          [-0.52 * morph.bodyChonk, 0.28, 0.45],
          [0.52 * morph.bodyChonk, 0.28, 0.45],
          [-0.52 * morph.bodyChonk, 0.28, -0.5],
          [0.52 * morph.bodyChonk, 0.28, -0.5]
        ];
        legCoords.forEach(([lx, ly, lz]) => {
          const leg = new THREE.Mesh(legGeo, mainMat);
          leg.position.set(lx, ly, lz);
          bodyGroup.add(leg);
        });

        // Wide Flat Axolotl Head
        headGroup.position.set(0, 1.32, 0.85);
        headGroup.scale.set(morph.headScale, morph.headScale, morph.headScale);
        bodyGroup.add(headGroup);

        const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.84, 22, 18), mainMat);
        headMesh.scale.set(1.28, 0.82, 0.98);
        headGroup.add(headMesh);

        // 3 Pairs of Feathery Branching External Pink Gills
        earGroup.scale.set(morph.earScale, morph.earScale, morph.earScale);
        headGroup.add(earGroup);

        [-1.08, 1.08].forEach((gx, sideIdx) => {
          [0.36, 0.06, -0.24].forEach((gy, rowIdx) => {
            const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.55, 10), pinkInnerMat);
            stalk.position.set(gx, gy, -0.08);
            stalk.rotation.z = sideIdx === 0 ? (1.25 - rowIdx * 0.25) : (-1.25 + rowIdx * 0.25);
            earGroup.add(stalk);

            const frond = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), pinkInnerMat);
            frond.scale.set(1.4, 0.65, 0.65);
            frond.position.set(gx * 1.18, gy + (0.12 - rowIdx * 0.08), -0.08);
            earGroup.add(frond);
          });
        });

        // Finned Salamander Paddle Tail
        tailGroup.position.set(0, 0.74, -0.82);
        tailGroup.scale.set(1, 1, morph.tailScale);
        bodyGroup.add(tailGroup);

        const tailCore = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.45, 14), mainMat);
        tailCore.rotation.x = -Math.PI / 2;
        tailCore.position.set(0, 0, -0.65);
        tailGroup.add(tailCore);

        const tailFin = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 14), pinkInnerMat);
        tailFin.scale.set(0.18, 1.25, 2.2);
        tailFin.position.set(0, 0.08, -0.75);
        tailGroup.add(tailFin);

        bodyAnchor.position.set(0, 0.78, 0.1);
        bodyGroup.add(bodyAnchor);
        headAnchor.position.set(0, 0.66, 0.0);
        headGroup.add(headAnchor);
        faceAnchor.position.set(0, -0.02, 0.82);
        headGroup.add(faceAnchor);
      }

      // Build Sims Facial Features (Eyes, Nose, Mouth)
      buildFacialFeatures(faceAnchor, config);
      if (species === "cat") {
        const whiskerMaterial = new THREE.MeshStandardMaterial({ color: 0x334155 });
        [-1, 1].forEach((side) => {
          [-1, 0, 1].forEach((row) => {
            const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6), whiskerMaterial);
            whisker.position.set(side * 0.52, -0.12 + row * 0.07, 0.03);
            whisker.rotation.z = Math.PI / 2 + side * row * 0.12;
            faceAnchor.add(whisker);
          });
        });
      }

      // Snap on 3D Hats, Sunglasses, Clothes & Mutations
      const auraGroup = attachWearablesAndMutations(root, bodyAnchor, backAnchor, headAnchor, eyesAnchor, config);

      root.userData = {
        bodyGroup,
        headGroup,
        tailGroup,
        auraGroup,
        headAnchor,
        eyesAnchor,
        bodyAnchor,
        backAnchor
      };

      return root;
    }

    window.PetStudioModels = { createPet: createDistinct3DPet };
})();
