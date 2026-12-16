import type { CSSProperties } from 'react';

/**
 * 사용자 화면 공통 아이콘 (Material Symbols, Apache 2.0 — 라이선스: public/licenses/MaterialSymbols-Apache-2.0.txt).
 * 네비·검색·뒤로·더보기·닫기에만 쓴다. 조회·댓글·투표 수는 글자로 쓴다.
 * 경로 데이터는 Material Symbols 원본 path 이며, 새 아이콘이 필요하면 같은 방식으로 여기에 추가한다.
 */
const PATHS = {
  search: ['M796-121 533-384q-30 26-69.96 40.5Q423.08-329 378-329q-108.16 0-183.08-75Q120-479 120-585t75-181q75-75 181.5-75t181 75Q632-691 632-584.85 632-542 618-502q-14 40-42 75l264 262-44 44ZM377-389q81.25 0 138.13-57.5Q572-504 572-585t-56.87-138.5Q458.25-781 377-781q-82.08 0-139.54 57.5Q180-666 180-585t57.46 138.5Q294.92-389 377-389Z'],
  arrowBack: ['M655-80 255-480l400-400 56 57-343 343 343 343-56 57Z'],
  more: ['M207.86-432Q188-432 174-446.14t-14-34Q160-500 174.14-514t34-14Q228-528 242-513.86t14 34Q256-460 241.86-446t-34 14Zm272 0Q460-432 446-446.14t-14-34Q432-500 446.14-514t34-14Q500-528 514-513.86t14 34Q528-460 513.86-446t-34 14Zm272 0Q732-432 718-446.14t-14-34Q704-500 718.14-514t34-14Q772-528 786-513.86t14 34Q800-460 785.86-446t-34 14Z'],
  chevronRight: ['M530-481 332-679l43-43 241 241-241 241-43-43 198-198Z'],
  close: ['m249-207-42-42 231-231-231-231 42-42 231 231 231-231 42 42-231 231 231 231-42 42-231-231-231 231Z'],
  home: ['M220-180h150v-250h220v250h150v-390L480-765 220-570v390Zm-60 60v-480l320-240 320 240v480H530v-250H430v250H160Zm320-353Z'],
  homeFill: ['M160-120v-480l320-240 320 240v480H560v-280H400v280H160Z'],
  notifications: ['M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160Zm320-302Zm0 422q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80ZM300-260h360v-304q0-75-52.5-127.5T480-744q-75 0-127.5 52.5T300-564v304Z'],
  notificationsFill: ['M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160ZM480-80q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80Z'],
  editSquare: ['M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h405l-60 60H180v600h600v-348l60-60v408q0 24-18 42t-42 18H180Zm300-360ZM360-360v-170l382-382q9-9 20-13t22-4q11 0 22.32 4.5Q817.63-920 827-911l83 84q8.61 8.96 13.3 19.78 4.7 10.83 4.7 22.02 0 11.2-4.5 22.7T910-742L530-360H360Zm508-425-84-84 84 84ZM420-420h85l253-253-43-42-43-42-252 251v86Zm295-295-43-42 43 42 43 42-43-42Z'],
  editSquareFill: ['M360-360v-170l382-382q9-9 20-13t22-4q11 0 22.5 4.5T827-911l83 84q9 9 13.5 20t4.5 22q0 11-4.5 22.5T910-742L530-360H360Zm440-355 68-70-84-84-69 69 85 85ZM180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h405L300-555v255h252l288-288v408q0 24-18 42t-42 18H180Z'],
  person: ['M480-481q-66 0-108-42t-42-108q0-66 42-108t108-42q66 0 108 42t42 108q0 66-42 108t-108 42ZM160-160v-94q0-38 19-65t49-41q67-30 128.5-45T480-420q62 0 123 15.5t127.92 44.69q31.3 14.13 50.19 40.97Q800-292 800-254v94H160Zm60-60h520v-34q0-16-9.5-30.5T707-306q-64-31-117-42.5T480-360q-57 0-111 11.5T252-306q-14 7-23 21.5t-9 30.5v34Zm260-321q39 0 64.5-25.5T570-631q0-39-25.5-64.5T480-721q-39 0-64.5 25.5T390-631q0 39 25.5 64.5T480-541Zm0-90Zm0 411Z'],
  personFill: ['M480-481q-66 0-108-42t-42-108q0-66 42-108t108-42q66 0 108 42t42 108q0 66-42 108t-108 42ZM160-160v-94q0-38 19-65t49-41q67-30 128.5-45T480-420q62 0 123 15.5T731-360q31 14 50 41t19 65v94H160Z'],
} as const;

export type IconName = keyof typeof PATHS;

/** 채워진 변형이 있는 아이콘. filled=true 이면 `<name>Fill` 경로를 쓴다. */
const FILLABLE: Partial<Record<IconName, 'homeFill' | 'notificationsFill' | 'editSquareFill' | 'personFill'>> = {
  home: 'homeFill',
  notifications: 'notificationsFill',
  editSquare: 'editSquareFill',
  person: 'personFill',
};

export function Icon({
  name,
  size = 24,
  filled = false,
  label,
  style,
  className,
}: {
  name: IconName;
  size?: number;
  filled?: boolean;
  /** 있으면 접근성 이름을 준다. 없으면 장식으로 숨긴다. */
  label?: string;
  style?: CSSProperties;
  className?: string;
}) {
  const key = filled && FILLABLE[name] ? FILLABLE[name]! : name;
  const d = PATHS[key];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 -960 960 960"
      width={size}
      height={size}
      fill="currentColor"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{ display: 'block', flexShrink: 0, ...style }}
    >
      {d.map((p) => <path key={p} d={p} />)}
    </svg>
  );
}
