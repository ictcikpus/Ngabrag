/* Extracted NGABRAG module. Original class implementation preserved. */
(function(root) {
  'use strict';
  root.NgabragHeroRig = Object.freeze({
    create({ GameState, THREE }) {
    class CharacterRigFactory {
      static createRig(app, equipment = {}) {
        const root = new THREE.Group();
        const bevel = (w,h,d,r) => rootVisual?.roundedBox(THREE,w,h,d,r) ?? new THREE.BoxGeometry(w,h,d);
        const rootVisual = globalThis.window?.NgabragVisual;

        const skinMat = new THREE.MeshStandardMaterial({ color: app.skinColor || '#c68642', roughness: 0.65 });
        const shirtMat = new THREE.MeshStandardMaterial({ color: app.shirtColor || '#f59e0b', roughness: 0.6 });
        const pantsMat = new THREE.MeshStandardMaterial({ color: app.pantsColor || '#1e293b', roughness: 0.72 });
        const shoesMat = new THREE.MeshStandardMaterial({ color: app.shoesColor || '#f8fafc', roughness: 0.5 });
        const hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

        // Pelvis (root hip pivot at y = 0.95)
        const pelvis = new THREE.Group();
        pelvis.position.set(0, 0.95, 0);
        root.add(pelvis);

        const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.26), pantsMat);
        pelvis.add(hipMesh);

        // Torso
        const torso = new THREE.Group();
        torso.position.set(0, 0.11, 0);
        pelvis.add(torso);

        const chestMesh = new THREE.Mesh(bevel(0.48, 0.56, 0.28, 0.045), shirtMat);
        chestMesh.position.set(0, 0.28, 0);
        chestMesh.castShadow = true;
        torso.add(chestMesh);

        // Backpack Gear (on back)
        const backpackMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 0.44, 0.2),
          new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.6 })
        );
        backpackMesh.position.set(0, 0.3, -0.22);
        backpackMesh.castShadow = true;
        backpackMesh.visible = false;
        torso.add(backpackMesh);

        // Head
        const head = new THREE.Group();
        head.position.set(0, 0.62, 0);
        torso.add(head);

        const headMesh = new THREE.Mesh(bevel(0.32, 0.34, 0.32, 0.045), skinMat);
        headMesh.position.set(0, 0.17, 0);
        headMesh.castShadow = true;
        head.add(headMesh);

        // Eyes
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
        const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), eyeMat);
        leftEye.position.set(-0.075, 0.2, 0.16);
        const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), eyeMat);
        rightEye.position.set(0.075, 0.2, 0.16);
        head.add(leftEye, rightEye);

        // Hair & Hats
        const hairShort = new THREE.Mesh(bevel(0.34, 0.12, 0.34, 0.025), hairMat);
        hairShort.position.set(0, 0.34, 0);
        head.add(hairShort);

        const capGroup = new THREE.Group();
        const capCrown = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.14, 0.35),
          new THREE.MeshStandardMaterial({ color: 0xd97706 })
        );
        capCrown.position.set(0, 0.35, 0);
        const capVisor = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.04, 0.22),
          new THREE.MeshStandardMaterial({ color: 0x0f172a })
        );
        capVisor.position.set(0, 0.29, 0.22);
        capGroup.add(capCrown, capVisor);
        capGroup.visible = false;
        head.add(capGroup);

        const helmetGroup = new THREE.Group();
        const helmetShell = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 14, 12),
          new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.45, roughness: 0.25 })
        );
        helmetShell.position.set(0, 0.2, 0);
        const helmetVisor = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.14, 0.18),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.15 })
        );
        helmetVisor.position.set(0, 0.21, 0.17);
        helmetGroup.add(helmetShell, helmetVisor);
        helmetGroup.visible = false;
        head.add(helmetGroup);

        // Glasses Gear
        const glassesMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.08, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.7, roughness: 0.2 })
        );
        glassesMesh.position.set(0, 0.2, 0.16);
        glassesMesh.visible = false;
        head.add(glassesMesh);

        // Mask Gear
        const maskMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.33, 0.12, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 })
        );
        maskMesh.position.set(0, 0.08, 0.16);
        maskMesh.visible = false;
        head.add(maskMesh);

        // Helper to create an articulated arm (Shoulder -> UpperArm -> Elbow -> Forearm -> Hand)
        const buildArm = (isLeft) => {
          const side = isLeft ? 1 : -1;
          const shoulderPivot = new THREE.Group();
          shoulderPivot.position.set(side * 0.32, 0.50, 0);
          torso.add(shoulderPivot);

          const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.14), shirtMat);
          upperArm.position.set(0, -0.14, 0);
          upperArm.castShadow = true;
          shoulderPivot.add(upperArm);

          const elbowPivot = new THREE.Group();
          elbowPivot.position.set(0, -0.28, 0);
          shoulderPivot.add(elbowPivot);

          const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.12), skinMat);
          forearm.position.set(0, -0.13, 0);
          forearm.castShadow = true;
          elbowPivot.add(forearm);

          const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.12), skinMat);
          hand.position.set(0, -0.28, 0);
          elbowPivot.add(hand);

          const gloveMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.18, 0.2),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
          );
          gloveMesh.position.set(0, -0.29, 0.02);
          gloveMesh.visible = false;
          elbowPivot.add(gloveMesh);

          return { shoulderPivot, elbowPivot, gloveMesh, upperArm, forearm };
        };

        const leftArm = buildArm(true);
        const rightArm = buildArm(false);

        // Blaster Gear on Right Forearm
        const blasterMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.14, 0.34),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.4 })
        );
        blasterMesh.position.set(0, -0.28, 0.15);
        blasterMesh.visible = false;
        rightArm.elbowPivot.add(blasterMesh);

        // Food Bowl & Drink Cup Props for Eat/Drink Animations
        const foodBowlMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.09, 0.11, 12),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
        );
        foodBowlMesh.position.set(0, -0.32, 0.12);
        foodBowlMesh.visible = false;
        rightArm.elbowPivot.add(foodBowlMesh);

        const drinkCupMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.065, 0.18, 12),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
        );
        drinkCupMesh.position.set(0, -0.31, 0.1);
        drinkCupMesh.visible = false;
        rightArm.elbowPivot.add(drinkCupMesh);

        // Helper to create an articulated leg (Hip -> Thigh -> Knee -> Shin -> Shoe)
        const buildLeg = (isLeft) => {
          const side = isLeft ? 1 : -1;
          const hipPivot = new THREE.Group();
          hipPivot.position.set(side * 0.13, -0.08, 0);
          pelvis.add(hipPivot);

          const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.42, 0.18), pantsMat);
          thigh.position.set(0, -0.21, 0);
          thigh.castShadow = true;
          hipPivot.add(thigh);

          const kneePivot = new THREE.Group();
          kneePivot.position.set(0, -0.42, 0);
          hipPivot.add(kneePivot);

          const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 0.16), pantsMat);
          shin.position.set(0, -0.19, 0);
          shin.castShadow = true;
          kneePivot.add(shin);

          const shoe = new THREE.Mesh(bevel(0.17, 0.11, 0.27, 0.022), shoesMat);
          shoe.position.set(0, -0.40, 0.04);
          shoe.castShadow = true;
          kneePivot.add(shoe);

          return { hipPivot, kneePivot, thigh, shin };
        };

        const leftLeg = buildLeg(true);
        const rightLeg = buildLeg(false);

        const rig = {
          root,
          pelvis,
          torso,
          head,
          leftShoulderPivot: leftArm.shoulderPivot,
          rightShoulderPivot: rightArm.shoulderPivot,
          leftElbowPivot: leftArm.elbowPivot,
          rightElbowPivot: rightArm.elbowPivot,
          leftHipPivot: leftLeg.hipPivot,
          rightHipPivot: rightLeg.hipPivot,
          leftKneePivot: leftLeg.kneePivot,
          rightKneePivot: rightLeg.kneePivot,
          materials: { skinMat, shirtMat, pantsMat, shoesMat },
          body: {
            chest: chestMesh, hip: hipMesh, headMesh,
            uaL: leftArm.upperArm, uaR: rightArm.upperArm, faL: leftArm.forearm, faR: rightArm.forearm,
            thL: leftLeg.thigh, thR: rightLeg.thigh, shL: leftLeg.shin, shR: rightLeg.shin
          },
          parts: {
            hairShort,
            capGroup,
            helmetGroup
          },
          backpackMesh,
          leftGloveMesh: leftArm.gloveMesh,
          rightGloveMesh: rightArm.gloveMesh,
          blasterMesh,
          glassesMesh,
          maskMesh,
          foodBowlMesh,
          drinkCupMesh
        };

        this.applyAppearance(rig, app, equipment);
        return rig;
      }

      static applyAppearance(rig, app = GameState.appearance, eq = GameState.equipped) {
        if (!rig) return;
        rig.materials.skinMat.color.set(app.skinColor || '#c68642');
        rig.materials.shirtMat.color.set(app.shirtColor || '#f59e0b');
        rig.materials.pantsMat.color.set(app.pantsColor || '#1e293b');
        rig.materials.shoesMat.color.set(app.shoesColor || '#f8fafc');

        rig.parts.hairShort.visible = app.hair === 'hair_short' || app.hair === 'hair_spiky';
        rig.parts.hairShort.scale.y = app.hair === 'hair_spiky' ? 1.55 : 1.0;
        rig.parts.capGroup.visible = app.hair === 'hair_cap';
        rig.parts.helmetGroup.visible = app.hair === 'hair_helmet';

        this.applyOutfit(rig, app, rig._ph ? rig._ph.tier : 0);

        rig.backpackMesh.visible = Boolean(eq.backpack);
        rig.leftGloveMesh.visible = Boolean(eq.gloves);
        rig.rightGloveMesh.visible = Boolean(eq.gloves);
        rig.blasterMesh.visible = Boolean(eq.blaster);
        rig.glassesMesh.visible = Boolean(eq.glasses);
        rig.maskMesh.visible = Boolean(eq.mask);
      }

      static buildOutfit(rig) {
        const { chest, thL, thR, shL, shR } = rig.body;
        const { shirtMat, pantsMat } = rig.materials;
        const topDetail = new THREE.MeshStandardMaterial({ roughness: 0.75 });
        const pantsDetail = new THREE.MeshStandardMaterial({ roughness: 0.75 });
        const trim = new THREE.MeshStandardMaterial({ color: 0x263445, roughness: 0.7 });
        const hardware = new THREE.MeshStandardMaterial({ color: 0xd5dce6, roughness: 0.45 });
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const box = (parent, mat, w, h, d, x, y, z) => {
          const mesh = new THREE.Mesh(geometry, mat);
          mesh.scale.set(w, h, d);
          mesh.position.set(x, y, z);
          parent.add(mesh);
          return mesh;
        };
        const group = (parent) => {
          const model = new THREE.Group();
          parent.add(model);
          return model;
        };

        const jacket = group(chest);
        box(jacket, shirtMat, 0.51, 0.54, 0.32, 0, 0, 0);
        box(jacket, trim, 0.32, 0.08, 0.33, 0, 0.25, 0);
        box(jacket, trim, 0.52, 0.055, 0.33, 0, -0.24, 0);
        box(jacket, hardware, 0.018, 0.46, 0.012, 0, 0.025, 0.164);
        for (const x of [-0.15, 0.15]) {
          box(jacket, topDetail, 0.17, 0.07, 0.022, x, 0.12, 0.167);
        }

        const batik = group(chest);
        box(batik, trim, 0.23, 0.035, 0.068, 0, 0.228, 0.128);
        for (const z of [-0.143, 0.143]) {
          for (const y of [-0.18, -0.06, 0.06, 0.18]) {
            for (const x of [-0.15, -0.05, 0.05, 0.15]) {
              box(batik, topDetail, 0.053, 0.053, 0.009, x, y, z).rotation.z = Math.PI / 4;
            }
          }
        }

        const hoodie = group(chest);
        box(hoodie, shirtMat, 0.52, 0.54, 0.34, 0, 0, 0);
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), shirtMat);
        hood.scale.set(1.05, 0.83, 0.66);
        hood.position.set(0, 0.235, -0.15);
        hoodie.add(hood);
        box(hoodie, topDetail, 0.29, 0.12, 0.042, 0, -0.14, 0.174);
        for (const x of [-0.055, 0.055]) {
          box(hoodie, hardware, 0.013, 0.14, 0.01, x, 0.15, 0.175);
        }

        const cargo = [];
        const training = [];
        [[thL, shL, 1], [thR, shR, -1]].forEach(([thigh, shin, side]) => {
          cargo.push(box(thigh, pantsDetail, 0.045, 0.21, 0.14, side * 0.092, -0.02, 0));
          cargo.push(box(thigh, trim, 0.05, 0.045, 0.145, side * 0.095, 0.065, 0));
          cargo.push(box(shin, pantsMat, 0.18, 0.35, 0.185, 0, 0.01, 0));
          for (const [leg, edge, height] of [[thigh, 0.085, 0.42], [shin, 0.075, 0.38]]) {
            training.push(box(leg, pantsDetail, 0.014, height, 0.047, side * edge, 0, 0));
            training.push(box(leg, pantsDetail, 0.026, height, 0.012, side * (edge - 0.021), 0, edge + 0.006));
          }
        });
        return { jacket, batik, hoodie, cargo, training, topDetail, pantsDetail };
      }

      static applyOutfit(rig, app, tearTier = 0) {
        const { top, pants } = app;
        const { skinMat, shirtMat, pantsMat } = rig.materials;
        const { faL, faR, shL, shR } = rig.body;
        const longSleeves = top === 'top_jaket' || top === 'top_hoodie';
        faL.material = faR.material = longSleeves && tearTier === 0 ? shirtMat : skinMat;
        shL.material = shR.material = pants === 'pants_shorts' ? skinMat : pantsMat;

        if (!rig.outfit) {
          if (!longSleeves && top !== 'top_batik' && pants !== 'pants_cargo' && pants !== 'pants_training') return;
          rig.outfit = this.buildOutfit(rig);
        }
        const { jacket, batik, hoodie, cargo, training, topDetail, pantsDetail } = rig.outfit;
        topDetail.color.setHex(0xffe2a0).lerp(shirtMat.color, 0.38);
        pantsDetail.color.setHex(0xe2e8f0).lerp(pantsMat.color, pants === 'pants_cargo' ? 0.76 : 0.22);
        jacket.visible = tearTier < 2 && top === 'top_jaket';
        batik.visible = tearTier < 2 && top === 'top_batik';
        hoodie.visible = tearTier < 2 && top === 'top_hoodie';
        cargo.forEach(mesh => { mesh.visible = pants === 'pants_cargo'; });
        training.forEach(mesh => { mesh.visible = pants === 'pants_training'; });
      }
    }


      return CharacterRigFactory;
    }
  });
})(window);
