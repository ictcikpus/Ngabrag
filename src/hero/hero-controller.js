/* Extracted NGABRAG module. Original class implementation preserved. */
(function(root) {
  'use strict';
  root.NgabragHeroController = Object.freeze({
    create({ GameState, THREE, CharacterRigFactory, GameStats, clamp, showToast, isTwoWheel, rideSeat }) {
    class HeroController {
      constructor(scene, world, sound) {
        this.scene = scene;
        this.world = world;
        this.sound = sound;

        this.rig = CharacterRigFactory.createRig(GameState.appearance, GameState.equipped);
        this.pos = new THREE.Vector3(0, 0.22, 16);
        this.yaw = Math.PI;
        this.velY = 0;
        this.isGrounded = true;
        this.jumpCount = 0;

        this.stance = 0;
        this.proneBlend = 0;
        this.walkCycle = 0;
        this.attackTimer = 0;
        this.guardCooldown = 0;
        this.attackBuffer = 0;
        this.attackDuration = 0.34;
        this.attackCombo = 0;
        this.comboResetTimer = 0;
        this.guardTimer = 0;
        this.pvpReaction = null;
        this.lungeVel = 0;
        this.pendingHit = null;
        this.combatBlend = 0;
        this.airBlend = 0;
        this.airTime = 0;
        this.wasGrounded = true;
        this.landTimer = 0;
        this.stepSign = 0;
        this._tmpV = new THREE.Vector3();
        this.fx = null;
        this.camCtrl = null;

        this.rollTimer = 0;
        this.rollDuration = 0.56;
        this.rollDir = new THREE.Vector3(0, 0, -1);

        this.emoteTimer = 0;
        this.emoteIndex = 0;
        this.consumeTimer = 0;
        this.consumeType = 'food';

        this.rig.root.position.copy(this.pos);
        this.scene.add(this.rig.root);
      }

      reactToPvp(direction, guarded, heavy) {
        const duration = guarded ? 0.23 : heavy ? 0.39 : 0.31;
        this.pvpReaction = { direction, duration, remaining: duration, guarded, heavy };
      }

      applyPvpReaction(dt) {
        const reaction = this.pvpReaction;
        if (!reaction) return;
        reaction.remaining -= dt;
        if (reaction.remaining <= 0 || GameState.health <= 0 || GameState.inVehicle || GameState.vehicleTransition) {
          this.pvpReaction = null;
          return;
        }
        // Apply after the regular pose, so walking and flight both show the same flinch.
        const phase = 1 - reaction.remaining / reaction.duration;
        const weight = Math.min(1, phase / 0.14) * (1 - phase) ** 1.6;
        const scale = weight * (reaction.guarded ? 0.53 : reaction.heavy ? 1.28 : 1);
        const yawSin = Math.sin(this.yaw), yawCos = Math.cos(this.yaw);
        const forward = reaction.direction.x * yawSin + reaction.direction.z * yawCos;
        const side = reaction.direction.x * yawCos - reaction.direction.z * yawSin;
        const { torso, head, leftElbowPivot, rightElbowPivot } = this.rig;
        torso.rotation.x += forward * 0.37 * scale;
        torso.rotation.z -= side * 0.33 * scale;
        head.rotation.x += forward * 0.30 * scale;
        head.rotation.y += side * 0.19 * scale;
        leftElbowPivot.rotation.x -= 0.40 * scale;
        rightElbowPivot.rotation.x -= 0.40 * scale;
      }

      triggerJump() {
        if (GameState.inVehicle || GameState.vehicleTransition || GameState.roomTransition) return;
        if (this.jumpCount >= 2) return;
        this.isCrouching = false;
        this.emoteTimer = 0;
        const isDouble = this.jumpCount === 1;
        this.velY = isDouble ? 8.8 : 8.2;
        this.isGrounded = false;
        this.jumpCount++;
        this.sound.playHeroJump(isDouble);
      }

      triggerGuard() {
        if (GameState.inVehicle || GameState.vehicleTransition || GameState.roomTransition || this.sky?.carrying || this.life?.busy || this.rollTimer > 0 || this.consumeTimer > 0 || this.attackTimer > 0.14 || this.pendingHit || this.guardCooldown > 0) return false;
        this.guardTimer = 1.05;
        this.guardCooldown = 1.45;
        this.attackBuffer = 0;
        this.isCrouching = false;
        this.emoteTimer = 0;
        return true;
      }

      consumeGuard(dir, factor = 0.35) {
        return root.NgabragCombatEvolution?.guard(this, GameState, dir, factor) || { guarded: this.guardTimer > 0, factor: this.guardTimer > 0 ? factor : 1 };
      }

      triggerAttack(citizens) {
        if (GameState.inVehicle || GameState.vehicleTransition || GameState.roomTransition || this.sky?.carrying) return;
        if (this.rollTimer > 0 || this.consumeTimer > 0) return;
        if (this.attackTimer > 0.14 || this.pendingHit) {
          if (this.attackTimer <= 0.24) this.attackBuffer = 0.25;
          return;
        }
        // Combat actions do not drain or require the shared sprint/nitro meter.
        this.attackBuffer = 0;

        this.isCrouching = false;
        this.emoteTimer = 0;
        this.attackTechnique = null;
        // 4-hit combo; tiap aliran bela diri mengubah tempo, jangkauan dan tenaga.
        this.attackCombo = (this.attackCombo % 4) + 1;
        this.comboResetTimer = 1.5;
        const durations = [0, 0.30, 0.34, 0.42, 0.56];
        const lunges = [0, 2.6, 3.4, 2.8, 4.0];
        const style = window.NgabragHeroCatalog?.styleById(GameState.combatStyle) || { speed: 1, lunge: 1 };
        this.currentMove = window.NgabragHeroCatalog?.moveByStyle(GameState.combatStyle, this.attackCombo) || null;
        const isLegStrike = this.currentMove?.kind === 'kick' || this.currentMove?.kind === 'knee';
        this.attackDuration = durations[this.attackCombo] / style.speed * (isLegStrike ? 1.13 : 1);
        this.attackTimer = this.attackDuration;
        this.lungeVel = lunges[this.attackCombo] * style.lunge;
        this.guardTimer = 0;
        this.hitFlourish = 0;

        this.sound.playPunchSwing(this.attackCombo);
        this.sound.playHeroAttackVoice(this.attackCombo);

        let fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));

        // Bantuan bidik mencakup Hero multiplayer, bukan hanya NPC.
        let assist = citizens.findInCone(this.pos, fwd, 3.4, 0.15);
        let closest = assist ? Math.hypot(assist.pos.x - this.pos.x, assist.pos.z - this.pos.z) : 3.5;
        const mp = this.life?.app?.multiplayer;
        if (mp?.room?.ready && mp.room.pvpEnabled) {
          const area = this.forest?.active ? 'forest' : 'city';
          for (const peer of mp.peers.values()) {
            if (peer.data?.area !== area || peer.data.vehicle || peer.data.hp <= 0) continue;
            const targetPos = peer.rig?.root?.position || peer.data;
            const dx = targetPos.x - this.pos.x, dz = targetPos.z - this.pos.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.1 || d >= closest || d > 3.5 || Math.abs(targetPos.y - this.pos.y) > 2.1) continue;
            if ((dx * fwd.x + dz * fwd.z) / d < 0.15) continue;
            assist = { pos: targetPos };
            closest = d;
          }
        }
        const skyTarget = this.sky?.aim(this.pos, fwd, GameState.equipped.blaster ? 12 : 5.2);
        if (skyTarget) assist = { pos: skyTarget };
        if (assist) {
          const want = Math.atan2(assist.pos.x - this.pos.x, assist.pos.z - this.pos.z);
          let d = want - this.yaw;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          this.yaw += d * 0.7;
          fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        }

        // Optional Blaster Projectile Effect
        if (GameState.equipped.blaster) {
          this.sound.playBlasterShot();
          if (this.fx) {
            const muzzle = this.pos.clone().addScaledVector(fwd, 0.7);
            muzzle.y += 1.25;
            this.fx.muzzleFlash(muzzle);
          }
          if (this.sky?.hitFrom(this.pos, fwd, 12, 27)) return;
          if (this.forest && this.pos.y < 16 && this.forest.bossShot(this, fwd)) return;
          const hitCitizen = citizens.findInCone(this.pos, fwd, 11.0, 0.75);
          if (hitCitizen) {
            this.sound.playHitImpact(true);
            citizens.onHitCitizen(hitCitizen, 35, fwd, false, 3);
            if (this.fx) {
              const hp = hitCitizen.pos.clone();
              hp.y += 1.3;
              this.fx.impactBurst(hp, fwd, 1.0);
              this.fx.floatText(hp.clone().setY(hp.y + 0.5), '35', '#7dd3fc', 1);
            }
          }
          return;
        }

        // Punch connects at the animation's impact frame (not instantly) for realistic timing
        const impactAt = isLegStrike ? 0.52 : [0, 0.40, 0.42, 0.44, 0.50][this.attackCombo];
        this.pendingHit = { t: this.attackDuration * impactAt, combo: this.attackCombo };
      }

      startTechnique(move) {
        this.isCrouching = false;
        this.stance = 0;
        GameState.heroStance = 0;
        this.emoteTimer = 0;
        this.attackTechnique = move;
        this.currentMove = null;
        this.attackTimer = this.attackDuration = move.duration;
        this.guardTimer = 0;
        this.attackBuffer = 0;
        this.lungeVel = move.lunge;
        this.pendingHit = { t: move.duration * move.impact, combo: move.combo, technique: move };
        this.sound.playPunchSwing(move.combo);
        this.sound.playHeroAttackVoice(move.combo);
      }

      _resolveTechnique(citizens, move, fwd) {
        const damage = Math.round((GameState.equipped.gloves ? 28 : 18) * GameStats.dmgMult() * move.damage * (this.power?.damageFactor || 1));
        if (this.sky?.hitFrom(this.pos, fwd, move.reach + 1.25, damage)) return;
        if (this.pos.y < 16 && this.forest?.bossMelee(this, fwd, move.reach, move.combo, move) && !move.splash) return;
        const targets = move.splash
          ? citizens.list.filter(c => {
            if (c.atHome || c.offShift || c.grakhorCaptured || c.downTimer > 0 || Math.abs(c.pos.y - this.pos.y) > 1.35) return false;
            const dx = c.pos.x - this.pos.x, dz = c.pos.z - this.pos.z;
            const d = Math.hypot(dx, dz);
            return d > 0.08 && d <= move.reach && (dx * fwd.x + dz * fwd.z) / d >= move.cone;
          })
          : [citizens.findInCone(this.pos, fwd, move.reach, move.cone)].filter(Boolean);
        if (!targets.length) { if (window.ngabragApp?.physics?.technique(this, fwd, move.reach, damage)) return; this.life?.tryHitBag(this, move.combo, move); return; }
        const dmg = Math.round((GameState.equipped.gloves ? 28 : 18) * GameStats.dmgMult() * move.damage * this.power.damageFactor);
        for (const target of targets) {
          const dir = move.splash ? target.pos.clone().sub(this.pos).setY(0).normalize() : fwd;
          citizens.onHitCitizen(target, dmg, dir, false, move.combo);
          this.power.scorch(target);
          this.power.elemental?.onHit(target, true);
          if (this.fx) {
            const hit = target.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
            this.fx.impactBurst(hit, dir, 0.9 + move.damage * 0.3);
            this.fx.floatText(hit.clone().add(new THREE.Vector3(0, 0.5, 0)), move.name, move.color, 1);
          }
        }
        this.sound.playHitImpact(true, move.combo === 4);
        this.fx?.hitStop(0.055);
        this.camCtrl?.addShake(0.21, 0.28);
      }

      _resolveHit(citizens, combo, technique) {
        const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        const move = technique ? null : (this.currentMove || window.NgabragHeroCatalog?.moveByStyle(GameState.combatStyle, combo));
        // Network combat uses this exact animation impact frame. Local NPC and
        // monster hits continue independently; players never award money.
        const heavyStyle = move?.kind === 'kick' || move?.kind === 'knee';
        this.life?.app?.multiplayer?.recordStrike(this, combo, technique || heavyStyle ? 'skill' : 'punch');
        if (technique) { this._resolveTechnique(citizens, technique, fwd); return; }
        const style = window.NgabragHeroCatalog?.styleById(GameState.combatStyle) || { reach: 0, damage: 1 };
        const reach = (GameState.equipped.gloves ? 2.6 : 2.15) + 0.3 + style.reach + (move?.reach || 0);
        const baseDmg = (GameState.equipped.gloves ? 28 : 18) * GameStats.dmgMult();
        const comboMult = [0, 1.0, 1.2, 1.45, 1.8][combo];
        const dmg = Math.round(baseDmg * comboMult * style.damage * (move?.power || 1) * (this.power?.damageFactor || 1));
        if (this.sky?.hitFrom(this.pos, fwd, reach + 1.20, dmg)) return;
        if (this.forest && this.pos.y < 16 && this.forest.bossMelee(this, fwd, reach, combo)) return;
        const target = citizens.findInCone(this.pos, fwd, reach, 0.4);
        if (!target) { if (this.life) this.life.tryHitBag(this, combo); return; }
        const heavy = combo >= 3 || this.power?.surge > 0;
        const finisher = combo === 4;

        this.sound.playHitImpact(heavy, finisher);
        const actual = citizens.onHitCitizen(target, dmg, fwd, false, combo);
        const dealt = typeof actual === 'number' ? actual : dmg;
        this.power?.scorch(target);
        this.power?.elemental?.onHit(target);
        if (combo >= 2) this.sound.playComboChime(combo - 1);

        const hp = target.pos.clone();
        hp.y += combo === 4 ? 1.55 : (combo === 1 ? 1.5 : 1.35);
        hp.addScaledVector(fwd, -0.3);

        if (this.fx) {
          this.fx.impactBurst(hp, fwd, 0.55 + combo * 0.3);
          const labels = ['', 'JAB!', 'CROSS!', 'HOOK!', 'UPPERCUT!'];
          const colors = ['', '#fde047', '#fdba74', '#fb7185', '#f472b6'];
          this.fx.floatText(hp.clone().setY(hp.y + 0.45), move?.label || labels[combo], colors[combo], 0.8 + combo * 0.12);
          this.fx.floatText(hp.clone().add(new THREE.Vector3(0.4, 0.05, 0)), `-${dealt}`, '#ffffff', 0.7);
          this.fx.hitStop(0.035 + combo * 0.018);
          if (finisher) this.fx.screenFlash('255,230,150', 0.4, 380);
        }
        if (this.camCtrl) {
          this.camCtrl.addShake(0.08 + combo * 0.035, 0.1 + combo * 0.07);
          this.camCtrl.kickFov(1.5 + combo * 1.6);
        }
      }

      triggerRoll(input = null, cameraYaw = Math.PI) {
        if (GameState.inVehicle || GameState.vehicleTransition || GameState.roomTransition) return;
        if (this.rollTimer > 0) return;
        this.isCrouching = false;
        this.emoteTimer = 0;
        this.guardTimer = 0;
        this.attackBuffer = 0;
        this.pendingHit = null;
        this.attackTimer = 0;
        this.lungeVel = 0;
        this.rollDuration = 0.56;
        this.rollTimer = this.rollDuration;

        // Roll toward active movement direction if pressed, otherwise forward
        if (input && Math.hypot(input.moveX, input.moveY) > 0.12) {
          const forwardAmt = -input.moveY;
          const rightAmt = input.moveX;
          const fwdX = Math.sin(cameraYaw);
          const fwdZ = Math.cos(cameraYaw);
          const rightX = -Math.cos(cameraYaw);
          const rightZ = Math.sin(cameraYaw);
          const wx = fwdX * forwardAmt + rightX * rightAmt;
          const wz = fwdZ * forwardAmt + rightZ * rightAmt;
          const len = Math.hypot(wx, wz) || 1;
          this.rollDir.set(wx / len, 0, wz / len);
          this.yaw = Math.atan2(this.rollDir.x, this.rollDir.z);
        } else {
          this.rollDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
        }

        this.sound.playPunchSwing(1);
      }

      // Posisi badan: 0 berdiri, 1 jongkok, 2 tiarap. isCrouching = "tidak berdiri" (tetap kompatibel dengan kode lama);
      // mengisi isCrouching = false dari mana pun otomatis berdiri tegak lagi.
      get isCrouching() { return (this.stance || 0) >= 1; }
      set isCrouching(v) { if (!v) this.stance = 0; else if (!this.stance) this.stance = 1; }

      // Tinggi pinggul agar telapak kaki tepat menapak tanah (pinggul 0.08 + paha 0.42 + betis 0.38 + sepatu 0.07)
      _footClearY(hL, kL, hR, kR) {
        const drop = (h, k) => 0.15 + 0.42 * Math.cos(h) + 0.38 * Math.cos(h + k);
        return Math.max(drop(hL, kL), drop(hR, kR)) + 0.01;
      }

      toggleCrouch() {
        if (GameState.inVehicle || GameState.vehicleTransition || GameState.roomTransition) return;
        this.stance = ((this.stance || 0) + 1) % 3;
        this.emoteTimer = 0;
        GameState.heroStance = this.stance;
        showToast(['Berdiri Tegak', 'Jongkok — jalan pelan & rendah', 'Tiarap — merayap, paling senyap'][this.stance], 'crouch');
      }

      triggerEmote() {
        if (GameState.inVehicle || GameState.vehicleTransition || GameState.roomTransition) return;
        this.isCrouching = false;
        this.emoteIndex = (this.emoteIndex % 4) + 1;
        this.emoteTimer = 1.65;
        this.sound.playHeroGreet();
        const names = [
          'Lambaian Bekasi–Karawang',
          'Salam Hormat Takzim',
          'Selebrasi Juara',
          'Joget Santai Bekasi–Karawang'
        ];
        showToast(`Gaya: ${names[this.emoteIndex - 1]}`, 'wave');
      }

      startConsumeAnimation(type = 'food') {
        this.consumeType = type;
        this.consumeTimer = 1.6;
        this.rig.foodBowlMesh.visible = type === 'food';
        this.rig.drinkCupMesh.visible = type === 'drink';
      }

      _getVehicleLocalPoint(vehicle, local) {
        const rotY = vehicle.yaw;
        const cos = Math.cos(rotY);
        const sin = Math.sin(rotY);
        return new THREE.Vector3(
          vehicle.pos.x + local.x * cos + local.z * sin,
          vehicle.pos.y + local.y,
          vehicle.pos.z - local.x * sin + local.z * cos
        );
      }

      _vehicleSeatLocal(vehicle, seatRole = 'driver') {
        if (isTwoWheel(vehicle.type)) return rideSeat(vehicle.type);
        // Kursi depan harus sejajar dengan setir/pintu, bukan tengah kabin.
        return new THREE.Vector3(seatRole === 'passenger' ? 0.42 : -0.42,
          vehicle.type === 'suv' ? 0.22 : 0.14, 0.58);
      }

      startVehicleTransition(vehicle, entering, seatRole = 'driver', emergency = false) {
        if ((entering && vehicle.disabled) || GameState.vehicleTransition || GameState.roomTransition) return;
        const isBike = isTwoWheel(vehicle.type);
        if (isBike) seatRole = 'driver';
        if (!entering) seatRole = GameState.vehicleRole || 'driver';
        const seatLocal = this._vehicleSeatLocal(vehicle, seatRole);

        const leftStandLocal = isBike
          ? new THREE.Vector3(-1.25, 0, -0.05)
          : new THREE.Vector3(-1.8, 0, 0.1);
        const rightStandLocal = isBike
          ? new THREE.Vector3(1.25, 0, -0.05)
          : new THREE.Vector3(1.8, 0, 0.1);

        let standLocal = seatRole === 'passenger' ? rightStandLocal : leftStandLocal;
        let useLeftDoor = seatRole !== 'passenger';
        const solids = root.NgabragSolidCollision;
        const isClear = local => {
          const pt = this._getVehicleLocalPoint(vehicle, local);
          return solids ? solids.clearPoint(pt, this.world, root.ngabragApp) : !this.world.isCircleBlocked(pt.x, pt.z, .58);
        };
        if (!entering) {
          if (!isClear(standLocal)) {
            standLocal = useLeftDoor ? rightStandLocal : leftStandLocal;
            useLeftDoor = !useLeftDoor;
          }
          if (solids && !isClear(standLocal)) {
            if (!emergency) { showToast('Tidak ada ruang aman untuk turun. Pindahkan kendaraan dahulu.', 'car'); return; }
            // Emergency ejection uses the nearest clear perimeter, or the roof if trapped.
            const box = solids.shape(vehicle);
            const alternatives = [new THREE.Vector3(0,0,-box.l-.7),new THREE.Vector3(0,0,box.l+.7),
              new THREE.Vector3(-box.w-.7,0,-box.l-.7),new THREE.Vector3(box.w+.7,0,box.l+.7)];
            standLocal = alternatives.find(isClear) || new THREE.Vector3(0,box.h+.05,0);
          }
        }

        const seatWorld = this._getVehicleLocalPoint(vehicle, seatLocal);
        const standWorld = this._getVehicleLocalPoint(vehicle, standLocal);

        if (entering) {
          const approach = solids?.boardingPath(this.pos, standWorld, vehicle, this.world, root.ngabragApp);
          if (solids && !approach) { showToast('Dekati pintu mobil dari sisi yang aman.', 'car'); return; }
          const walk = approach && (approach.length>1 || this.pos.distanceTo(standWorld)>.48) ? approach : null;
          this.isCrouching = false;
          this.emoteTimer = 0;
          this.guardTimer = 0;
          GameState.vehicleTransition = {
            entering: true,
            vehicle,
            seatRole,
            seatLocal,
            standLocal,
            useLeftDoor,
            progress: 0,
            duration: isBike ? 0.5 : 0.56,
            startPos: this.pos.clone(),
            startYaw: this.yaw,
            approach: walk,
            endPos: seatWorld
          };
          if (vehicle.doorPivot) this.sound.playDoorSound(true);
        } else {
          vehicle.speed *= 0.35;
          GameState.inVehicle = false;
          GameState.activeVehicle = null;
          this.sound.stopVehicleEngine();
          this.sound.syncRadio(false);
          GameState.vehicleTransition = {
            entering: false,
            vehicle,
            seatRole,
            seatLocal,
            standLocal,
            useLeftDoor,
            progress: 0,
            duration: isBike ? 0.48 : 0.54,
            startPos: seatWorld,
            startYaw: vehicle.yaw,
            endPos: standWorld
          };
          if (vehicle.doorPivot && useLeftDoor) this.sound.playDoorSound(true);
        }
      }

      startRoomTransition(door) {
        if (door.disabled || GameState.roomTransition || GameState.inVehicle || GameState.vehicleTransition) return;
        this.isCrouching = false;
        this.emoteTimer = 0;
        door.isOpen = true;
        door.autoCloseTimer = 1.5;
        this.sound.playDoorSound(true);

        const insideBuilding = this.world.getBuildingAt(this.pos.x, this.pos.z);
        const isExiting = Boolean(insideBuilding);
        if (door.buildingTitle === 'RS BEKASI SEHAT') {
          this.sound.playHospitalTransition(isExiting ? 'exit' : 'enter');
        }
        const dirSign = isExiting ? 1 : -1;
        const distOffset = isExiting ? 2.8 : 2.9;

        const targetX = door.worldPos.x + door.normal.x * dirSign * distOffset;
        const targetZ = door.worldPos.z + door.normal.z * dirSign * distOffset;
        const targetY = this.world.getGroundHeight(targetX, targetZ);
        const targetPos = new THREE.Vector3(targetX, targetY, targetZ);

        const targetYaw = Math.atan2(targetPos.x - this.pos.x, targetPos.z - this.pos.z);
        GameState.roomTransition = {
          door,
          isExiting,
          progress: 0,
          duration: 0.56,
          startPos: this.pos.clone(),
          endPos: targetPos,
          startYaw: this.yaw,
          targetYaw
        };
      }

      _updateDrivingPose(vehicle, steerInput = 0) {
        const isBike = isTwoWheel(vehicle.type);
        const localSeat = this._vehicleSeatLocal(vehicle, GameState.vehicleRole);

        this.pos.copy(this._getVehicleLocalPoint(vehicle, localSeat));
        this.yaw = vehicle.yaw;
        this.rig.root.position.copy(this.pos);
        this.rig.root.rotation.set(0, this.yaw, isBike ? -steerInput * 0.24 : 0);

        this.rig.pelvis.position.y = isBike ? 0.44 : 0.28;
        this.rig.pelvis.rotation.set(0, 0, 0);
        this.rig.torso.rotation.set(isBike ? 0.32 : 0.08, 0, 0);
        this.rig.head.rotation.set(0, 0, 0);
        this.rig.leftHipPivot.rotation.set(isBike ? -1.15 : -1.35, 0, isBike ? 0.28 : 0.08);
        this.rig.rightHipPivot.rotation.set(isBike ? -1.15 : -1.35, 0, isBike ? -0.28 : -0.08);
        this.rig.leftKneePivot.rotation.set(1.35, 0, 0);
        this.rig.rightKneePivot.rotation.set(1.35, 0, 0);

        const steerAngle = steerInput * 0.2;
        if (isBike) {
          // Kedua tangan memegang setang dan kaki menekuk mengikuti motor.
          this.rig.leftShoulderPivot.rotation.set(-1.25 + steerAngle, 0.18, 0.18);
          this.rig.rightShoulderPivot.rotation.set(-1.25 - steerAngle, -0.18, -0.18);
          this.rig.leftElbowPivot.rotation.set(-0.25, 0, 0);
          this.rig.rightElbowPivot.rotation.set(-0.25, 0, 0);
        } else if (GameState.vehicleRole === 'passenger') {
          // Penumpang duduk santai; jangan tampak ikut memegang setir.
          this.rig.leftShoulderPivot.rotation.set(-0.32, 0.08, 0.08);
          this.rig.rightShoulderPivot.rotation.set(-0.32, -0.08, -0.08);
          this.rig.leftElbowPivot.rotation.set(-0.75, 0, 0);
          this.rig.rightElbowPivot.rotation.set(-0.75, 0, 0);
        } else {
          this.rig.leftShoulderPivot.rotation.set(-1.08 + steerAngle, 0.22, 0.14);
          this.rig.rightShoulderPivot.rotation.set(-1.08 - steerAngle, -0.22, -0.14);
          this.rig.leftElbowPivot.rotation.set(-0.48, 0, 0);
          this.rig.rightElbowPivot.rotation.set(-0.48, 0, 0);
        }
        if (vehicle.type === 'horse' || vehicle.type === 'bicycle') this._ridePose(vehicle, steerInput);
      }

      _ridePose(v, steer) {
        const r = this.rig;
        if (v.type === 'horse') {
          const g = v.gait || 0;
          const sp = Math.min(1, Math.abs(v.speed) / 8);
          r.root.position.y += (v.bob || 0);
          r.torso.rotation.set(0.08 + sp * 0.2 + Math.sin(g * 2) * 0.04 * sp, 0, 0);
          r.leftHipPivot.rotation.set(-0.5, 0, 0.62);
          r.rightHipPivot.rotation.set(-0.5, 0, -0.62);
          r.leftKneePivot.rotation.set(0.95 + Math.sin(g) * 0.1 * sp, 0, 0);
          r.rightKneePivot.rotation.set(0.95 - Math.sin(g) * 0.1 * sp, 0, 0);
          r.leftShoulderPivot.rotation.set(-0.85 + steer * 0.12, 0.1, 0.1);
          r.rightShoulderPivot.rotation.set(-0.85 - steer * 0.12, -0.1, -0.1);
          r.leftElbowPivot.rotation.set(-1.0, 0, 0);
          r.rightElbowPivot.rotation.set(-1.0, 0, 0);
          r.head.rotation.set(-0.05 - sp * 0.1, -steer * 0.2, 0);
        } else {
          const ped = v.ped || 0;
          r.torso.rotation.set(0.55, 0, 0);
          r.leftHipPivot.rotation.set(-0.95 + Math.sin(ped) * 0.55, 0, 0.1);
          r.rightHipPivot.rotation.set(-0.95 - Math.sin(ped) * 0.55, 0, -0.1);
          r.leftKneePivot.rotation.set(1.05 + Math.cos(ped) * 0.55, 0, 0);
          r.rightKneePivot.rotation.set(1.05 - Math.cos(ped) * 0.55, 0, 0);
          r.leftShoulderPivot.rotation.set(-1.25 + steer * 0.1, 0.12, 0.12);
          r.rightShoulderPivot.rotation.set(-1.25 - steer * 0.1, -0.12, -0.12);
          r.leftElbowPivot.rotation.set(-0.3, 0, 0);
          r.rightElbowPivot.rotation.set(-0.3, 0, 0);
          r.head.rotation.set(-0.3, -steer * 0.25, 0);
        }
      }

      update(dt, input, cameraYaw, citizens) {
        // Stamina passive regeneration
        if ((!input.sprint || this.life?.gymActivity) && this.rollTimer <= 0 && this.attackTimer <= 0 && this.guardTimer <= 0) {
          GameState.nitro = Math.min(100, GameState.nitro + 12 * dt * GameStats.staMult() * (root.NgabragSurvival?.staminaFactor(GameState.survival) ?? 1));
        }

        this.guardCooldown = Math.max(0, this.guardCooldown - dt);
        this._lowCombatStamina = Math.max(0, (this._lowCombatStamina || 0) - dt);
        if (GameState.inVehicle || GameState.vehicleTransition || GameState.roomTransition || this.life?.busy) {
          this.attackBuffer = 0; this.guardTimer = 0;
        }
        // 1. Handle Vehicle Boarding/Dismounting Transition
        if (GameState.vehicleTransition) {
          const tr = GameState.vehicleTransition;
          if (tr.entering && tr.vehicle.disabled) {
            this.pos.copy(tr.startPos);
            root.NgabragSolidCollision?.resolveHero(this.pos, this.world, root.ngabragApp);
            this.rig.root.position.copy(this.pos);
            window.ngabragApp?.multiplayer?.releaseVehicle(tr.vehicle, tr.seatRole);
            if (tr.vehicle.doorPivot) tr.vehicle.doorPivot.rotation.y = 0;
            GameState.vehicleTransition = null;
            return;
          }
          // Hold the existing boarding transition until the NPC has cleared the seat.
          if (tr.entering && tr.driverExit) {
            const manager = window.ngabragApp?.vehicles;
            if (manager && !tr.vehicle.disabled && !window.ngabragApp?.multiplayer?.remoteVehicle?.(tr.vehicle)) { manager.advanceTrafficDriverExit(tr.vehicle, tr, dt, this, citizens); return; }
            window.ngabragApp?.multiplayer?.releaseVehicle(tr.vehicle, tr.seatRole);
            GameState.vehicleTransition = null;
            if (tr.vehicle.doorPivot) tr.vehicle.doorPivot.rotation.y = 0;
            return;
          }
          if (tr.entering && tr.approach?.length) {
            const next = tr.approach[0], delta = next.clone().sub(this.pos), d = delta.length();
            if (!root.NgabragSolidCollision?.clearPoint(next, this.world, root.ngabragApp)) {
              window.ngabragApp?.multiplayer?.releaseVehicle(tr.vehicle, tr.seatRole);
              if(tr.vehicle.doorPivot)tr.vehicle.doorPivot.rotation.y=0;
              GameState.vehicleTransition = null; return;
            }
            const before = this.pos.clone();
            this.pos.addScaledVector(delta,d>0?Math.min(1,dt*4.8/d):0);
            if(root.NgabragSolidCollision) root.NgabragSolidCollision.moveHero(this.pos,before,this.world,root.ngabragApp);
            if(this.pos.distanceTo(next)<.04)tr.approach.shift();
            else if(this.pos.distanceTo(before)<.002) {
              window.ngabragApp?.multiplayer?.releaseVehicle(tr.vehicle,tr.seatRole);
              if(tr.vehicle.doorPivot)tr.vehicle.doorPivot.rotation.y=0;
              GameState.vehicleTransition=null;return;
            }
            this.yaw=Math.atan2(delta.x,delta.z);this.rig.root.position.copy(this.pos);this.rig.root.rotation.set(0,this.yaw,0);
            this.walkCycle+=this.pos.distanceTo(before)*5;
            const swing=Math.sin(this.walkCycle)*.55;
            this.rig.pelvis.position.y=.95;this.rig.leftHipPivot.rotation.x=swing;this.rig.rightHipPivot.rotation.x=-swing;
            this.rig.leftKneePivot.rotation.x=Math.max(0,-swing);this.rig.rightKneePivot.rotation.x=Math.max(0,swing);
            this.rig.leftShoulderPivot.rotation.x=-swing;this.rig.rightShoulderPivot.rotation.x=swing;
            if (!tr.approach.length) tr.startPos.copy(this.pos);
            return;
          }
          const isBike = isTwoWheel(tr.vehicle.type);
          tr.progress = Math.min(1, tr.progress + dt / tr.duration);
          const p = tr.progress;
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

          const liveSeat = this._getVehicleLocalPoint(tr.vehicle, tr.seatLocal);
          const liveStand = this._getVehicleLocalPoint(tr.vehicle, tr.standLocal);
          const fromPos = tr.entering ? tr.startPos : liveSeat;
          const toPos = tr.entering ? liveSeat : liveStand;

          this.pos.lerpVectors(fromPos, toPos, ease);
          this.pos.y += Math.sin(p * Math.PI) * (isBike ? 0.28 : 0.16);
          this.rig.root.visible = true;
          this.rig.root.position.copy(this.pos);

          const seatBlend = tr.entering
            ? clamp((p - 0.3) / 0.7, 0, 1)
            : clamp(1 - p / 0.7, 0, 1);
          const sitEase = seatBlend * seatBlend * (3 - 2 * seatBlend);

          const boardYaw = tr.vehicle.yaw + (tr.useLeftDoor ? Math.PI * 0.45 : -Math.PI * 0.45);
          const targetYaw = tr.entering
            ? (p < 0.45 ? boardYaw : tr.vehicle.yaw)
            : (p < 0.55 ? boardYaw : tr.vehicle.yaw + (tr.useLeftDoor ? Math.PI * 0.5 : -Math.PI * 0.5));
          let yawDiff = targetYaw - this.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          this.yaw += yawDiff * Math.min(1, dt * 12);
          this.rig.root.rotation.set(0, this.yaw, 0);

          const seatedPelvisY = isBike ? 0.44 : 0.28;
          const legLift = isBike ? Math.sin(p * Math.PI) : 0;
          this.rig.pelvis.position.y = THREE.MathUtils.lerp(0.95, seatedPelvisY, sitEase) + legLift * 0.12;
          this.rig.torso.rotation.set((isBike ? 0.32 : 0.08) * sitEase, 0, 0);

          const hipBend = (isBike ? -1.15 : -1.35) * sitEase;
          const hipSpread = (isBike ? 0.28 : 0.08) * sitEase;
          this.rig.leftHipPivot.rotation.set(hipBend, 0, hipSpread);
          this.rig.rightHipPivot.rotation.set(hipBend, 0, -hipSpread - legLift * 1.15);
          this.rig.leftKneePivot.rotation.set(1.35 * sitEase, 0, 0);
          this.rig.rightKneePivot.rotation.set(1.35 * sitEase + legLift * 0.9, 0, 0);

          const doorReach = (!isBike && tr.vehicle.doorPivot && tr.useLeftDoor)
            ? Math.sin(Math.min(1, p * 2.1) * Math.PI) * 0.85
            : 0;
          this.rig.leftShoulderPivot.rotation.set(-1.15 * sitEase, 0.2 * sitEase, 0.12);
          this.rig.rightShoulderPivot.rotation.set(-1.15 * sitEase - doorReach, -0.2 * sitEase, -0.12);
          this.rig.leftElbowPivot.rotation.set(-0.45 * sitEase, 0, 0);
          this.rig.rightElbowPivot.rotation.set(-0.45 * sitEase - doorReach * 0.4, 0, 0);

          if (tr.vehicle.doorPivot && tr.useLeftDoor) {
            const doorSwing = (tr.driverExited ? Math.cos(p * Math.PI * 0.5) : Math.sin(p * Math.PI)) * 1.12;
            tr.vehicle.doorPivot.rotation.y = doorSwing;
          }

          if (p >= 1) {
            if (tr.vehicle.doorPivot) {
              tr.vehicle.doorPivot.rotation.y = 0;
              if (tr.useLeftDoor) this.sound.playDoorSound(false);
            }
            if (tr.entering && !tr.vehicle.disabled) {
              GameState.inVehicle = true;
              GameState.activeVehicle = tr.vehicle;
              GameState.vehicleRole = tr.seatRole;
              if (tr.seatRole === 'driver') tr.vehicle.boardGrace = 0.95;
              this.sound.syncRadio(!tr.vehicle.noEngine && tr.seatRole === 'driver');
              showToast(`${tr.seatRole === 'passenger' ? 'Menumpang' : 'Mengendarai'} ${tr.vehicle.name}`, isBike ? 'bike' : 'car');
            } else {
              window.ngabragApp?.multiplayer?.releaseVehicle(tr.vehicle, tr.seatRole);
              GameState.vehicleRole = 'driver';
              this.pos.copy(liveStand);
              this.world.resolveCircleCollision(this.pos, 0.58);
              root.NgabragSolidCollision?.resolveHero(this.pos, this.world, root.ngabragApp);
              this.pos.y = Math.max(this.world.getGroundHeight(this.pos.x, this.pos.z), liveStand.y);
              this.rig.root.position.copy(this.pos);
              this.rig.pelvis.position.y = 0.95;
              this.rig.pelvis.rotation.set(0, 0, 0);
              this.rig.torso.rotation.set(0, 0, 0);
              this.rig.head.rotation.set(0, 0, 0);
              this.rig.leftHipPivot.rotation.set(0, 0, 0);
              this.rig.rightHipPivot.rotation.set(0, 0, 0);
              this.rig.leftKneePivot.rotation.set(0, 0, 0);
              this.rig.rightKneePivot.rotation.set(0, 0, 0);
            }
            GameState.vehicleTransition = null;
          }
          return;
        }

        // 2. Handle Room Entry/Exit Transition
        if (GameState.roomTransition) {
          const rt = GameState.roomTransition;
          rt.progress = Math.min(1, rt.progress + dt / rt.duration);
          const p = rt.progress;
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

          rt.endPos.y = this.world.getGroundHeight(rt.endPos.x, rt.endPos.z);
          this.pos.lerpVectors(rt.startPos, rt.endPos, ease);
          this.rig.root.position.copy(this.pos);

          let yawDiff = rt.targetYaw - this.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          this.yaw += yawDiff * Math.min(1, dt * 14);
          this.rig.root.rotation.set(0, this.yaw, 0);

          this.walkCycle += dt * 11.5;
          const swing = Math.sin(this.walkCycle) * 0.58;
          const doorPush = Math.sin(Math.min(1, p * 1.9) * Math.PI) * 0.95;
          this.rig.pelvis.position.y = 0.95;
          this.rig.torso.rotation.set(0.06, 0, 0);
          this.rig.leftHipPivot.rotation.set(swing, 0, 0);
          this.rig.rightHipPivot.rotation.set(-swing, 0, 0);
          this.rig.leftKneePivot.rotation.set(Math.max(0, -swing) * 0.75, 0, 0);
          this.rig.rightKneePivot.rotation.set(Math.max(0, swing) * 0.75, 0, 0);
          this.rig.leftShoulderPivot.rotation.set(-swing * 0.7, 0, 0.08);
          this.rig.rightShoulderPivot.rotation.set(swing * 0.4 - doorPush, 0, -0.08);
          this.rig.leftElbowPivot.rotation.set(-0.25, 0, 0);
          this.rig.rightElbowPivot.rotation.set(-0.25 - doorPush * 0.45, 0, 0);

          if (p >= 1) {
            this.pos.copy(rt.endPos);
            this.rig.root.position.copy(this.pos);
            GameState.roomTransition = null;
            const bld = this.world.getBuildingAt(this.pos.x, this.pos.z);
            GameState.currentBuilding = bld;
            showToast(bld ? `Masuk ke ${bld.title}` : 'Keluar ke Jalan Bekasi–Karawang', 'door');
          }
          return;
        }

        // 3. Driving Pose
        if (GameState.inVehicle && GameState.activeVehicle) {
          this._updateDrivingPose(GameState.activeVehicle, input.moveX);
          return;
        }

        // 3b. Life-system activities (gym, sitting, fishing...)
        if (this.life && this.life.heroUpdate(dt, input, cameraYaw)) return;

        // 4. On-Foot Timers
        if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
        if (this.pendingHit) {
          this.pendingHit.t -= dt;
          if (this.pendingHit.t <= 0) {
            const { combo, technique } = this.pendingHit;
            this.pendingHit = null;
            this._resolveHit(citizens, combo, technique);
          }
        }
        if (this.attackBuffer > 0) {
          this.attackBuffer = Math.max(0, this.attackBuffer - dt);
          if (this.attackBuffer > 0 && this.attackTimer <= 0.12 && !this.pendingHit) {
            this.attackBuffer = 0;
            if (!(this.attackCombo === 3 && !GameState.equipped.blaster && this.power?.useTechnique?.({ auto: true }))) this.triggerAttack(citizens);
          }
        }
        if (this.comboResetTimer > 0) {
          this.comboResetTimer -= dt;
          if (this.comboResetTimer <= 0) this.attackCombo = 0;
        }
        if (this.guardTimer > 0) this.guardTimer = Math.max(0, this.guardTimer - dt);
        if (this.emoteTimer > 0) this.emoteTimer = Math.max(0, this.emoteTimer - dt);

        if (this.consumeTimer > 0) {
          this.consumeTimer -= dt;
          if (this.consumeTimer <= 0) {
            this.rig.foodBowlMesh.visible = false;
            this.rig.drinkCupMesh.visible = false;
          }
        }

        // 5. Camera-relative Horizontal Movement (Aligned to Three.js right-handed camera)
        const forwardAmt = -input.moveY;
        const rightAmt = input.moveX;
        const inputMag = Math.min(1, Math.hypot(rightAmt, forwardAmt));

        const fwdX = Math.sin(cameraYaw);
        const fwdZ = Math.cos(cameraYaw);
        const rightX = -Math.cos(cameraYaw);
        const rightZ = Math.sin(cameraYaw);
        const worldX = fwdX * forwardAmt + rightX * rightAmt;
        const worldZ = fwdZ * forwardAmt + rightZ * rightAmt;
        if (this.power?.flying) {
          this.power.updateFlight(dt, worldX, worldZ, inputMag, input.sprint);
          return;
        }

        if (inputMag > 0.08 && this.emoteTimer > 0) {
          this.emoteTimer = 0;
        }

        const moveOrigin = this.pos.clone();
        const isSprinting = input.sprint && inputMag > 0.15 && !this.isCrouching && GameState.nitro > 2 && this.attackTimer <= 0 && this.guardTimer <= 0 && this.rollTimer <= 0;
        if (isSprinting) {
          GameState.nitro = Math.max(0, GameState.nitro - 20 * dt);
        }

        const moveSpeed = (this.stance === 2 ? 1.7 : this.stance === 1 ? 3.2 : (isSprinting ? 10.6 : 6.2)) * (this.attackTimer > 0 ? 0.5 : this.guardTimer > 0 ? 0.65 : 1) * GameStats.speedMult();
        if (this.rollTimer > 0) {
          this.rollTimer = Math.max(0, this.rollTimer - dt);
          const dur = this.rollDuration || 0.56;
          const rollProg = 1 - this.rollTimer / dur;
          const rollSpeed = 9.5 + Math.sin(rollProg * Math.PI) * 4.5;
          this.pos.addScaledVector(this.rollDir, rollSpeed * dt);
        } else if (inputMag > 0.08) {
          const normLen = Math.hypot(worldX, worldZ) || 1;
          const dirX = worldX / normLen;
          const dirZ = worldZ / normLen;
          this.pos.x += dirX * moveSpeed * inputMag * dt;
          this.pos.z += dirZ * moveSpeed * inputMag * dt;

          const targetYaw = Math.atan2(dirX, dirZ);
          let diff = targetYaw - this.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.yaw += diff * Math.min(1, dt * 14);
        }

        // Boxing lunge: step into the punch during the strike phase
        if (this.lungeVel > 0.05) {
          const lp = this.attackDuration > 0 ? 1 - this.attackTimer / this.attackDuration : 1;
          if (lp > 0.12 && lp < 0.5 && this.attackTimer > 0) {
            this.pos.x += Math.sin(this.yaw) * this.lungeVel * dt;
            this.pos.z += Math.cos(this.yaw) * this.lungeVel * dt;
          }
          if (lp >= 0.5 || this.attackTimer <= 0) this.lungeVel = 0;
        }

        // Resolve walls at the Hero's height, then look for support below the feet.
        const tryMoving = inputMag > 0.08;
        const contact = tryMoving ? (this.moveContact ??= { kind: null }) : null;
        if (contact) contact.kind = null;
        const attemptedX = this.pos.x, attemptedZ = this.pos.z;
        if (root.NgabragSolidCollision) root.NgabragSolidCollision.moveHero(this.pos, moveOrigin, this.world, root.ngabragApp, contact);
        else this.world.resolveCircleCollision(this.pos, 0.58, true, contact);
        if (contact?.kind && (attemptedX - this.pos.x) * worldX + (attemptedZ - this.pos.z) * worldZ > 0.003 * inputMag) {
          this.life?.app?.playerHints?.noteObstacle(contact.kind, dt);
        }
        const { x, y, z } = this.pos;
        const building = this.world.getBuildingAt(x, z);
        GameState.currentBuilding = building && y < building.h - 0.04 ? building : null;
        const terrainY = this.world.getGroundHeight(x, z);
        const stepHeight = this.isGrounded ? 0.28 : 0.035;
        const staticSurface = this.world.getLandingSurface?.(x, z, y + stepHeight) ?? null;
        const vehicleSurface = root.NgabragSolidCollision?.roof(this.pos, y + stepHeight, root.ngabragApp) ?? null;
        const surfaceY = staticSurface == null ? vehicleSurface : vehicleSurface == null ? staticSurface : Math.max(staticSurface, vehicleSurface);
        const groundFloorY = Math.max(terrainY, surfaceY ?? terrainY);
        const walkingOnSurface = surfaceY != null && this.isGrounded && Math.abs(y - surfaceY) <= stepHeight;
        if (walkingOnSurface) this.pos.y = surfaceY;
        if (!this.isGrounded || this.pos.y > groundFloorY + 0.06) {
          this.velY -= 22 * dt;
          this.pos.y += this.velY * dt;
          if (this.pos.y <= groundFloorY) {
            this.pos.y = groundFloorY;
            this.velY = 0;
            this.isGrounded = true;
            this.jumpCount = 0;
          }
        } else {
          this.pos.y += (groundFloorY - this.pos.y) * Math.min(1, dt * 24);
          this.velY = 0;
          this.isGrounded = true;
        }

        // Apply position & yaw
        this.rig.root.position.copy(this.pos);
        this.rig.root.rotation.y = this.yaw;

        // 6. Full-Body Tucked Forward Somersault Roll Animation
        if (this.rollTimer > 0) {
          const dur = this.rollDuration || 0.56;
          const p = clamp(1 - this.rollTimer / dur, 0, 1);
          const tuck = Math.sin(p * Math.PI);

          this.rig.pelvis.position.y = 0.95 - tuck * 0.46;
          this.rig.pelvis.rotation.set(p * Math.PI * 2, 0, 0);
          this.rig.torso.rotation.set(tuck * 0.55, 0, 0);
          this.rig.head.rotation.set(tuck * 0.5, 0, 0);

          this.rig.leftHipPivot.rotation.set(-tuck * 1.65, 0, 0.08);
          this.rig.rightHipPivot.rotation.set(-tuck * 1.65, 0, -0.08);
          this.rig.leftKneePivot.rotation.set(tuck * 2.05, 0, 0);
          this.rig.rightKneePivot.rotation.set(tuck * 2.05, 0, 0);

          this.rig.leftShoulderPivot.rotation.set(-tuck * 1.35, -0.2, 0.15);
          this.rig.rightShoulderPivot.rotation.set(-tuck * 1.35, 0.2, -0.15);
          this.rig.leftElbowPivot.rotation.set(-tuck * 1.45, 0, 0);
          this.rig.rightElbowPivot.rotation.set(-tuck * 1.45, 0, 0);
          return;
        }

        // Reset full-body roll rotation cleanly
        this.rig.pelvis.rotation.set(0, 0, 0);
        this.rig.head.rotation.set(0, 0, 0);

        // 7. Articulated Walking, Boxing Footwork, Landing & Emote Pose
        const crouchBlend = this.stance === 1 ? 1 : 0;
        this.proneBlend += ((this.stance === 2 ? 1 : 0) - this.proneBlend) * Math.min(1, dt * 7);
        const pb = this.proneBlend;
        GameState.heroStance = this.stance;
        const moving = inputMag > 0.08 && this.isGrounded;
        const inCombat = (this.attackTimer > 0 || this.guardTimer > 0) && this.consumeTimer <= 0 && !this.isCrouching;
        this.combatBlend += ((inCombat ? 1 : 0) - this.combatBlend) * Math.min(1, dt * 11);
        this.airBlend += ((this.isGrounded ? 0 : 1) - this.airBlend) * Math.min(1, dt * 13);
        const cb = this.combatBlend;
        const air = this.airBlend;

        // Landing detection (squash + dust + thud)
        if (!this.isGrounded) {
          this.airTime += dt;
        } else if (!this.wasGrounded) {
          if (this.airTime > 0.16) {
            this.landTimer = 0.26;
            this.sound.playLand(clamp(this.airTime * 1.6, 0.6, 1.4));
            if (this.fx) this.fx.landRing(this.pos, clamp(this.airTime * 1.3, 0.6, 1.3));
          }
          this.airTime = 0;
        }
        this.wasGrounded = this.isGrounded;
        const landEnv = this.landTimer > 0 ? this.landTimer / 0.26 : 0;
        if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);

        if (moving) {
          this.walkCycle += dt * (isSprinting ? 14.5 : (inCombat ? 8.2 : 9.5)) * Math.max(0.5, inputMag);
        } else {
          this.walkCycle += dt * (inCombat ? 4.6 : 2.2);
        }

        // Footstep sounds + dust on every heel strike
        const cosNow = Math.cos(this.walkCycle);
        const stepSign = cosNow >= 0 ? 1 : -1;
        if (moving && !this.isCrouching && this.rollTimer <= 0 && this.stepSign !== 0 && stepSign !== this.stepSign) {
          this.sound.playFootstep(isSprinting);
          if (this.fx && (isSprinting || Math.random() < 0.25)) {
            const back = this.pos.clone();
            back.x -= Math.sin(this.yaw) * 0.25;
            back.z -= Math.cos(this.yaw) * 0.25;
            this.fx.dustPuff(back, isSprinting ? 2 : 1, isSprinting ? 0.7 : 0.45);
          }
        }
        this.stepSign = stepSign;

        const strideAmp = moving
          ? (this.stance === 2 ? 0.34 : this.stance === 1 ? 0.42 : (isSprinting ? 0.95 : 0.62)) * inputMag * (1 - cb * 0.45)
          : 0.03;
        const swing = Math.sin(this.walkCycle) * strideAmp;
        const bounce = Math.abs(Math.sin(this.walkCycle * 1.0));

        // ---- Attack envelope: wind-up (pull back) -> strike -> recovery ----
        const smooth = (x) => x * x * (3 - 2 * x);
        let p = 0;
        let e = 0;
        if (this.attackTimer > 0) {
          p = 1 - this.attackTimer / this.attackDuration;
          if (p < 0.18) e = -0.22 * smooth(p / 0.18);
          else if (p < 0.45) e = -0.22 + 1.22 * smooth((p - 0.18) / 0.27);
          else e = 1 - smooth((p - 0.45) / 0.55);
        }
        const ext = Math.max(0, e);      // punch extension 0..1
        const wind = Math.max(0, -e);    // wind-up pull-back 0..0.22 (scaled below)
        const wn = wind / 0.22;

        // ---- Leg base pose: walk + boxing stance (lead = left foot) ----
        let hipL = swing;
        let hipR = -swing;
        let kneeL = Math.max(0, -swing) * (isSprinting ? 1.25 : 0.9);
        let kneeR = Math.max(0, swing) * (isSprinting ? 1.25 : 0.9);
        let zL = 0;
        let zR = 0;

        // Crouch
        hipL += crouchBlend * -0.78;
        hipR += crouchBlend * -0.78;
        kneeL += crouchBlend * 1.38;
        kneeR += crouchBlend * 1.38;
        zL += crouchBlend * 0.08;
        zR -= crouchBlend * 0.08;

        // Tiarap: kaki menjulur di belakang, merayap bergantian
        kneeL += pb * (0.18 + Math.max(0, -swing) * 1.2);
        kneeR += pb * (0.18 + Math.max(0, swing) * 1.2);
        hipL += pb * 0.1; hipR += pb * 0.1;

        // Boxing stance: staggered feet, bent knees, bouncing on toes
        const shuffle = Math.sin(this.walkCycle * 1.0) * (moving ? 0.18 : 0.05);
        hipL += cb * (-0.32 + shuffle);
        hipR += cb * (0.28 - shuffle);
        kneeL += cb * (0.42 + bounce * 0.12);
        kneeR += cb * (0.58 + bounce * 0.1);
        zL += cb * 0.12;
        zR -= cb * 0.14;

        // Kuda-kuda tiap bela diri punya tumpuan yang berbeda dari tinju.
        if (GameState.combatStyle === 'silat') {
          hipL -= cb * 0.13; kneeL += cb * 0.20; zL += cb * 0.32;
          hipR += cb * 0.12; zR -= cb * 0.18;
        } else if (GameState.combatStyle === 'karate') {
          hipL -= cb * 0.24; hipR += cb * 0.24;
          kneeL += cb * 0.14; kneeR += cb * 0.08;
        } else if (GameState.combatStyle === 'taekwondo') {
          hipL -= cb * 0.13; kneeL += cb * 0.26;
          hipR += cb * 0.22; zR -= cb * 0.20;
        } else if (GameState.combatStyle === 'muaythai') {
          kneeL += cb * 0.20; kneeR += cb * 0.18;
          zL += cb * 0.12; zR -= cb * 0.12;
        }

        // Airborne tuck / reach
        if (air > 0.02) {
          const rising = this.velY > 0 ? 1 : 0;
          hipL = THREE.MathUtils.lerp(hipL, rising ? -0.75 : -0.35, air);
          hipR = THREE.MathUtils.lerp(hipR, rising ? -0.2 : 0.25, air);
          kneeL = THREE.MathUtils.lerp(kneeL, rising ? 1.05 : 0.4, air);
          kneeR = THREE.MathUtils.lerp(kneeR, rising ? 0.5 : 0.7, air);
        }

        // Landing squash
        hipL -= landEnv * 0.4;
        hipR -= landEnv * 0.4;
        kneeL += landEnv * 0.75;
        kneeR += landEnv * 0.75;

        let torsoPitch = crouchBlend * 0.28 + (isSprinting ? 0.26 : (moving ? 0.09 : 0.03)) + cb * 0.12 + landEnv * 0.25;
        let torsoYaw = 0;
        let pelvisDrop = 0;

        // Arm pose variables default to boxing guard / walking swing
        let lsX, lsY, lsZ, leX, rsX, rsY, rsZ, reX;
        let armsHandled = false;

        // Upper Body: Eat/Drink > Boxing Combo > Boxing Guard > Emote > Walk Swing
        if (this.consumeTimer > 0) {
          const sipWave = Math.sin(this.consumeTimer * 8) * 0.22;
          this.rig.rightShoulderPivot.rotation.set(-1.35 + sipWave, -0.35, -0.15);
          this.rig.rightElbowPivot.rotation.set(-1.55 - sipWave, 0, 0);
          this.rig.leftShoulderPivot.rotation.set(-0.2, 0.1, 0.12);
          this.rig.leftElbowPivot.rotation.set(-0.35, 0, 0);
          armsHandled = true;
        } else if (this.attackTimer > 0) {
          const guardLeft = [-0.95, 0.25, 0.14];
          const guardRight = [-0.98, -0.25, -0.14];
          lsX = guardLeft[0]; lsY = guardLeft[1]; lsZ = guardLeft[2]; leX = -1.85;
          rsX = guardRight[0]; rsY = guardRight[1]; rsZ = guardRight[2]; reX = -1.85;
          const move = this.attackTechnique ? null : this.currentMove;

          if (this.attackTechnique?.id === 'telapak') {
            lsX = rsX = -0.94 - 0.68 * ext;
            lsY = 0.20 - ext * 0.22;
            rsY = -lsY;
            leX = reX = -1.72 + 1.64 * ext;
            hipL -= 0.34 * ext;
            torsoPitch += 0.21 * ext;
          } else if (this.attackTechnique?.id === 'sapuan') {
            const kick = Math.sin(p * Math.PI);
            torsoYaw -= 1.48 * kick;
            hipL -= 1.15 * kick;
            kneeL += 0.48 * wn;
            kneeR += 0.24 * kick;
            zL += 0.66 * kick;
            lsX = -0.8 - 0.36 * kick;
            rsX = -0.62 + 1.05 * kick;
            lsZ = 0.22 + 0.79 * kick;
            rsZ = -0.39 - 0.82 * kick;
            leX = reX = -1.21 + 0.95 * kick;
          } else if (this.attackTechnique?.id === 'palu') {
            const raise = Math.sin(Math.min(1, p / 0.42) * Math.PI / 2) * (1 - ext);
            lsX = rsX = -1.0 - 1.85 * raise - 0.33 * ext;
            leX = reX = -1.30 + 0.90 * ext;
            torsoPitch += 0.39 * ext;
            pelvisDrop += 0.15 * ext;
            kneeL += 0.26 * ext;
            kneeR += 0.3 * ext;
          } else if (move?.kind === 'kick') {
            const kick = Math.sin(clamp(p, 0, 1) * Math.PI);
            const right = this.attackCombo % 2 === 0 || ['round', 'spin'].includes(move.variant);
            const turn = move.variant === 'spin' ? 1.85
              : move.variant === 'round' ? 1.1 : move.variant === 'side' ? 0.7 : 0.22;
            torsoYaw += (right ? 1 : -1) * turn * kick;
            torsoPitch += (move.variant === 'sweep' ? 0.55 : -0.12) * kick;
            pelvisDrop += (move.variant === 'sweep' ? 0.2 : 0.045) * kick;
            if (right) {
              hipR -= (move.variant === 'sweep' ? 1.12 : 1.67) * kick;
              kneeR += 0.85 * wn + (move.variant === 'sweep' ? 0.28 : 0.12) * kick;
              zR -= (move.variant === 'side' ? 0.88 : 0.44) * kick;
              kneeL += 0.28 * kick;
            } else {
              hipL -= (move.variant === 'sweep' ? 1.1 : 1.64) * kick;
              kneeL += 0.85 * wn + 0.14 * kick;
              zL += (move.variant === 'sweep' ? 0.92 : 0.42) * kick;
              kneeR += 0.22 * kick;
            }
            // Lengan melindungi wajah saat menendang, bukan melakukan jab.
            lsX = -0.88 - 0.12 * kick; rsX = -0.85 - 0.12 * kick;
            lsY = 0.38; rsY = -0.38;
            leX = reX = -1.54;
          } else if (move?.kind === 'knee') {
            const strike = Math.sin(p * Math.PI);
            hipR -= 1.42 * strike;
            kneeR += 1.72 * strike;
            kneeL += 0.18 * strike;
            torsoPitch += 0.28 * strike;
            lsX = rsX = -1.32;
            lsY = 0.38; rsY = -0.38;
            leX = reX = -1.8;
          } else if (move?.kind === 'palm') {
            const left = this.attackCombo % 2 === 1;
            torsoYaw += (left ? -0.68 : 0.68) * ext;
            torsoPitch += 0.24 * ext;
            if (left) {
              lsX -= 0.72 * ext; lsY -= 0.4 * ext; leX += 1.65 * ext;
              hipL -= 0.44 * ext; kneeR += 0.32 * ext;
            } else {
              rsX -= 0.72 * ext; rsY += 0.4 * ext; reX += 1.65 * ext;
              hipR -= 0.44 * ext; kneeL += 0.32 * ext;
            }
          } else if (move?.kind === 'karate') {
            const left = this.attackCombo === 1;
            torsoYaw += (left ? -0.57 : 0.57) * ext;
            hipL -= 0.2 * ext; kneeR += 0.2 * ext;
            if (left) {
              lsX = -1.05 - 0.72 * ext; leX = -1.46 + 1.44 * ext;
              rsX = -0.32; reX = -1.28;
            } else {
              rsX = -1.05 - 0.72 * ext; reX = -1.46 + 1.44 * ext;
              lsX = -0.32; leX = -1.28;
            }
          } else if (move?.kind === 'elbow') {
            const strike = Math.sin(p * Math.PI);
            torsoYaw += (move.variant === 'spin' ? -1.4 : 0.75) * strike;
            rsX = -1.62 + 0.24 * strike;
            rsY = -0.18 + 0.92 * strike;
            rsZ = -0.38 - 0.42 * strike;
            reX = -1.95;
            lsX = -1.12; leX = -1.78;
            kneeL += 0.3 * strike;
          } else if (this.attackCombo === 1) {
            // Lead Jab: quick straight left, lead foot slides in
            torsoYaw = -ext * 0.24 + wn * 0.1;
            lsX = -0.95 - 0.62 * ext + 0.22 * wn;
            lsY = 0.25 - 0.32 * ext;
            leX = -1.85 + 1.78 * ext - 0.15 * wn;
            hipL += -0.3 * ext;
            kneeL += 0.12 * ext;
            hipR += 0.1 * ext;
            torsoPitch += ext * 0.06;
          } else if (this.attackCombo === 2) {
            // Rear Cross: rotate hips, push off the back foot
            torsoYaw = ext * 0.55 - wn * 0.12;
            torsoPitch += ext * 0.12;
            rsX = -0.98 - 0.6 * ext + 0.2 * wn;
            rsY = -0.25 + 0.4 * ext;
            reX = -1.85 + 1.75 * ext - 0.15 * wn;
            lsX = -1.05; lsY = 0.32; leX = -1.95;
            hipR += -0.42 * ext;
            kneeR += -0.3 * ext;
            hipL += 0.1 * ext;
            kneeL += 0.22 * ext;
          } else if (this.attackCombo === 3) {
            // Lead Hook: big torso rotation, pivot on lead foot, rear heel lifts
            torsoYaw = -ext * 0.78 + wn * 0.28;
            lsX = -1.3;
            lsY = 0.2 - 0.5 * wn + 0.95 * ext;
            lsZ = 0.14 + 0.52 * ext;
            leX = -1.5 - 0.1 * ext;
            kneeL += 0.28 * ext;
            hipR += 0.16 * ext;
            kneeR += 0.3 * ext;
            torsoPitch += ext * 0.08;
          } else {
            // Rear Uppercut: dip the knees, then explode upward
            const dip = Math.sin(clamp(p / 0.46, 0, 1) * Math.PI);
            const rise = clamp(Math.sin(clamp((p - 0.2) / 0.4, 0, 1) * Math.PI), 0, 1);
            pelvisDrop += dip * 0.14 - rise * 0.05;
            kneeL += dip * 0.5;
            kneeR += dip * 0.55;
            hipL += -dip * 0.22;
            hipR += -dip * 0.2;
            torsoYaw = ext * 0.42;
            torsoPitch += dip * 0.18 - ext * 0.2;
            rsX = -0.45 - 1.3 * ext + 0.5 * wn;
            rsY = -0.3 + 0.1 * ext;
            rsZ = -0.14 - 0.22 * ext;
            reX = -1.9 + 0.75 * ext - 0.25 * wn;
            lsX = -1.05; lsY = 0.3; leX = -1.9;
          }
        } else if (this.guardTimer > 0) {
          // Sikap siaga menyesuaikan gaya, bukan semua meniru boxing.
          const bob = Math.sin(this.walkCycle * 1.6) * 0.06;
          lsX = -0.92 + bob; lsY = 0.25; lsZ = 0.14; leX = -1.85;
          rsX = -0.95 - bob; rsY = -0.25; rsZ = -0.14; reX = -1.85;
          torsoYaw = Math.sin(this.walkCycle * 0.8) * 0.06;
          if (GameState.combatStyle === 'silat') {
            lsX = -1.46; lsY = 0.48; leX = -0.92;
            rsX = -0.65; rsY = -0.38; reX = -0.82;
            torsoYaw = -0.16;
          } else if (GameState.combatStyle === 'karate') {
            lsX = -0.8; lsY = 0.28; leX = -0.92;
            rsX = -0.36; rsY = -0.14; reX = -1.28;
            torsoYaw = -0.24;
          } else if (GameState.combatStyle === 'taekwondo') {
            lsX = -0.65; lsY = 0.28; leX = -1.05;
            rsX = -0.63; rsY = -0.25; reX = -1.05;
            torsoYaw = 0.19;
          } else if (GameState.combatStyle === 'muaythai') {
            lsX = -1.28; lsY = 0.22; leX = -1.72;
            rsX = -1.28; rsY = -0.22; reX = -1.72;
          }
        } else if (this.emoteTimer > 0) {
          const t = (1.65 - this.emoteTimer) * 7.5;
          if (this.emoteIndex === 1) {
            // Lambaian Bekasi–Karawang
            this.rig.rightShoulderPivot.rotation.set(-2.65, 0, -0.35 + Math.sin(t * 1.4) * 0.35);
            this.rig.rightElbowPivot.rotation.set(-0.35, 0, 0);
            this.rig.leftShoulderPivot.rotation.set(-0.15, 0, 0.15);
            this.rig.leftElbowPivot.rotation.set(-0.3, 0, 0);
          } else if (this.emoteIndex === 2) {
            // Salam Hormat Takzim
            torsoPitch = 0.28;
            this.rig.leftShoulderPivot.rotation.set(-1.25, 0.55, 0.25);
            this.rig.rightShoulderPivot.rotation.set(-1.25, -0.55, -0.25);
            this.rig.leftElbowPivot.rotation.set(-1.65, 0, 0);
            this.rig.rightElbowPivot.rotation.set(-1.65, 0, 0);
          } else if (this.emoteIndex === 3) {
            // Selebrasi Juara
            const pump = Math.abs(Math.sin(t)) * 0.45;
            this.rig.leftShoulderPivot.rotation.set(-2.75 + pump, 0, 0.25);
            this.rig.rightShoulderPivot.rotation.set(-2.75 + pump, 0, -0.25);
            this.rig.leftElbowPivot.rotation.set(-0.4, 0, 0);
            this.rig.rightElbowPivot.rotation.set(-0.4, 0, 0);
          } else {
            // Joget Santai Bekasi–Karawang
            torsoYaw = Math.sin(t) * 0.28;
            this.rig.leftShoulderPivot.rotation.set(-1.1 + Math.sin(t) * 0.45, 0.2, 0.25);
            this.rig.rightShoulderPivot.rotation.set(-1.1 - Math.sin(t) * 0.45, -0.2, -0.25);
            this.rig.leftElbowPivot.rotation.set(-1.25, 0, 0);
            this.rig.rightElbowPivot.rotation.set(-1.25, 0, 0);
          }
          armsHandled = true;
        } else {
          // Natural Walk/Run Arm Swing (opposite to legs), arms rise a little while airborne
          lsX = -swing * 0.95 - crouchBlend * 0.3 - air * 0.9;
          lsY = 0; lsZ = 0.1 + air * 0.5;
          leX = -0.22 - Math.max(0, swing) * 0.45 - crouchBlend * 0.4 - (isSprinting ? 0.6 : 0);
          rsX = swing * 0.95 - crouchBlend * 0.3 - air * 0.9;
          rsY = 0; rsZ = -0.1 - air * 0.5;
          reX = -0.22 - Math.max(0, -swing) * 0.45 - crouchBlend * 0.4 - (isSprinting ? 0.6 : 0);
          torsoYaw = -swing * 0.14;
          if (pb > 0.01) {
            lsX = lsX * (1 - pb) + (-2.6 + swing * 1.1) * pb;
            rsX = rsX * (1 - pb) + (-2.6 - swing * 1.1) * pb;
            leX = leX * (1 - pb) + (-0.45 - Math.max(0, -swing) * 0.8) * pb;
            reX = reX * (1 - pb) + (-0.45 - Math.max(0, swing) * 0.8) * pb;
            lsZ += pb * 0.22; rsZ -= pb * 0.22;
            torsoYaw *= (1 - pb);
          }
        }

        if (!armsHandled) {
          this.rig.leftShoulderPivot.rotation.set(lsX, lsY, lsZ);
          this.rig.leftElbowPivot.rotation.set(leX, 0, 0);
          this.rig.rightShoulderPivot.rotation.set(rsX, rsY, rsZ);
          this.rig.rightElbowPivot.rotation.set(reX, 0, 0);
        }

        // Pelvis height: stance, walking bob, idle bounce, landing squash
        let targetPelvisY = this.stance === 2 ? 0.27 : (this.stance === 1 ? this._footClearY(hipL, kneeL, hipR, kneeR) : THREE.MathUtils.lerp(0.95, 0.85, cb));
        if (moving) targetPelvisY -= Math.abs(cosNow) * 0.05 * inputMag * (isSprinting ? 1.5 : 1);
        if (inCombat && !moving) targetPelvisY += bounce * 0.028;
        targetPelvisY -= landEnv * 0.16 + pelvisDrop;
        this.rig.pelvis.position.y += (targetPelvisY - this.rig.pelvis.position.y) * Math.min(1, dt * 18);

        // Hip twist separate from shoulders (legs counter-rotate so feet stay planted)
        const pelvisYaw = torsoYaw * 0.38;
        this.rig.pelvis.rotation.y = pelvisYaw;
        this.rig.pelvis.rotation.x = pb * 1.43;
        this.rig.leftHipPivot.rotation.set(hipL, -pelvisYaw * 0.85, zL);
        this.rig.rightHipPivot.rotation.set(hipR, -pelvisYaw * 0.85, zR);
        this.rig.leftKneePivot.rotation.set(kneeL, 0, 0);
        this.rig.rightKneePivot.rotation.set(kneeR, 0, 0);

        // Jejak serangan mengikuti tangan atau kaki sesuai aliran bela diri.
        if (this.fx && this.attackTimer > 0 && p > 0.2 && p < 0.62 && !GameState.equipped.blaster) {
          const useLeft = this.attackTechnique?.id === 'telapak' || (!this.attackTechnique && (this.attackCombo === 1 || this.attackCombo === 3));
          const isLegStrike = !this.attackTechnique && ['kick', 'knee'].includes(this.currentMove?.kind);
          const joint = isLegStrike
            ? (useLeft ? this.rig.leftKneePivot : this.rig.rightKneePivot)
            : (useLeft ? this.rig.leftElbowPivot : this.rig.rightElbowPivot);
          this._tmpV.set(0, isLegStrike ? -0.45 : -0.32, 0);
          joint.localToWorld(this._tmpV);
          const color = this.power?.surge > 0 ? 0x67e8f9
            : (this.attackTechnique ? parseInt(this.attackTechnique.color.slice(1), 16) : (this.attackCombo >= 3 ? 0xffb0c0 : 0xffe9a0));
          this.fx.trail(this._tmpV, color, 0.3 + ext * 0.12);
        }

        this.rig.torso.rotation.set(torsoPitch, torsoYaw - pelvisYaw, 0);
        this.rig.head.rotation.x -= pb * 1.2;

      }
    }


      return HeroController;
    }
  });
})(window);
