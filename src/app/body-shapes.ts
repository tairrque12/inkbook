/** The body figure: SVG paths shared by the body map and the 3D book. */

export type View = "front" | "back";

/** Half a figure, drawn on the viewer's right of x=100 and mirrored for the other side. */
const LIMBS: [string, string][] = [
  ["shoulder", "M117 71C134 71 149 79 152 99L136 105L133 86Z"],
  ["upper-arm", "M136 107L152 101C157 116 158 133 157 151L142 151C140 135 138 121 136 107Z"],
  ["forearm", "M142 154L157 154C160 173 160 191 157 209L147 209C143 191 142 173 142 154Z"],
  ["hand", "M147 212L157 212C163 221 163 233 156 243C149 243 144 227 147 212Z"],
  ["thigh", "M102 218L134 209C137 241 133 271 127 301L108 301C104 271 102 241 102 218Z"],
  ["lower-leg", "M108 304L127 304C131 330 125 360 120 388L110 388C106 360 105 330 108 304Z"],
  ["foot", "M110 391L120 391C127 398 129 406 125 411L109 411C107 403 108 397 110 391Z"],
];

export const PAIRED: Record<View, [string, string][]> = {
  front: [
    ["chest", "M101 73L115 71L131 86L133 118C122 126 109 125 101 122Z"],
    ["ribs", "M132 122C130 141 128 155 127 169L119 169L119 128C124 127 129 125 132 122Z"],
    ["hip", "M101 172L127 172C131 183 133 194 134 206L102 215Z"],
    ...LIMBS,
  ],
  back: [
    ["upper-back", "M101 73L115 71L131 86L133 118C131 127 130 133 129 138L101 138Z"],
    ["hip", "M101 172L127 172C132 183 135 194 134 206C124 217 109 218 101 214Z"],
    ...LIMBS,
  ],
};

export const CENTRE: Record<View, [string, string][]> = {
  front: [
    ["neck", "M90 53L110 53L113 69L100 71L87 69Z"],
    ["stomach", "M83 128C89 128 95 127 100 125C105 127 111 128 117 128L117 169L83 169Z"],
  ],
  back: [
    ["neck", "M90 53L110 53L113 69L100 71L87 69Z"],
    ["lower-back", "M71 141L129 141L127 169L73 169Z"],
  ],
};
