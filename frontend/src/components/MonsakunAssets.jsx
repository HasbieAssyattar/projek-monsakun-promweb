// Kumpulan aset SVG inline, maskot MONI, ikon UI, modal dialog, dropdown kelas, dan toast
/* eslint-disable react-refresh/only-export-components */
import { useState, useCallback, useEffect, useRef } from 'react';
import { useAudioPrefs } from '../utils/audio';

// Peta string SVG vektor inline (logo, lencana, 14 pose MONI, dan latar halaman)
const RAW_SVGS = {
  "logo_moni_mark": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\" width=\"128\" height=\"128\" fill=\"none\"><rect x=\"4\" y=\"8\" width=\"120\" height=\"116\" rx=\"30\" fill=\"#1D4ED8\"/><rect x=\"4\" y=\"4\" width=\"120\" height=\"114\" rx=\"30\" fill=\"#2563EB\"/><circle cx=\"64\" cy=\"64\" r=\"46\" fill=\"#3B82F6\" opacity=\"0.45\"/><path d=\"M104 16 L106.5 22 L112.5 24.5 L106.5 27 L104 33 L101.5 27 L95.5 24.5 L101.5 22 Z\" fill=\"#FACC15\"/><path d=\"M35 55 L26 21 C25 15 32 12 37 16 L60 36 Z\" fill=\"#F59E0B\"/><path d=\"M26 21 C25 15 32 12 37 16 L44 22 L31 32 Z\" fill=\"#1E293B\"/><path d=\"M38 50 L34 28 L52 42 Z\" fill=\"#FFFBF2\"/><path d=\"M93 55 L102 21 C103 15 96 12 91 16 L68 36 Z\" fill=\"#F59E0B\"/><path d=\"M102 21 C103 15 96 12 91 16 L84 22 L97 32 Z\" fill=\"#1E293B\"/><path d=\"M90 50 L94 28 L76 42 Z\" fill=\"#FFFBF2\"/><path d=\"M26 67 C26 44 43 32 64 32 C85 32 102 44 102 67 C102 85 88 99 64 99 C40 99 26 85 26 67 Z\" fill=\"#FBBF24\"/><path d=\"M28 71 L20 76 L31 82 Z\" fill=\"#FFFBF2\"/><path d=\"M100 71 L108 76 L97 82 Z\" fill=\"#FFFBF2\"/><path d=\"M28 71 C36 66 46 71 54 74 C60 71 68 71 74 74 C82 71 92 66 100 71 C97 88 84 99 64 99 C44 99 31 88 28 71 Z\" fill=\"#FFFBF2\"/><path d=\"M58 33 L64 24 L70 33 Z\" fill=\"#F59E0B\"/><path d=\"M36 96 C46 104 82 104 92 96 C95 103 91 112 82 114 C72 116 56 116 46 114 C37 112 33 103 36 96 Z\" fill=\"#FB7185\"/><rect x=\"54\" y=\"100\" width=\"20\" height=\"11\" rx=\"5.5\" fill=\"#F43F5E\"/><circle cx=\"47\" cy=\"63\" r=\"14.5\" fill=\"#E0F2FE\" fill-opacity=\"0.65\" stroke=\"#1D4ED8\" stroke-width=\"4.5\"/><circle cx=\"81\" cy=\"63\" r=\"14.5\" fill=\"#E0F2FE\" fill-opacity=\"0.65\" stroke=\"#1D4ED8\" stroke-width=\"4.5\"/><path d=\"M61.5 63 Q64 60 66.5 63\" stroke=\"#1D4ED8\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><circle cx=\"47.5\" cy=\"63\" r=\"5\" fill=\"#1E293B\"/><circle cx=\"49.5\" cy=\"60.8\" r=\"1.9\" fill=\"#FFFFFF\"/><circle cx=\"80.5\" cy=\"63\" r=\"5\" fill=\"#1E293B\"/><circle cx=\"82.5\" cy=\"60.8\" r=\"1.9\" fill=\"#FFFFFF\"/><ellipse cx=\"34\" cy=\"77\" rx=\"5.2\" ry=\"3\" fill=\"#FB7185\" opacity=\"0.55\"/><ellipse cx=\"94\" cy=\"77\" rx=\"5.2\" ry=\"3\" fill=\"#FB7185\" opacity=\"0.55\"/><path d=\"M59 74 C59 71.8 69 71.8 69 74 C69 77 66.2 80 64 80 C61.8 80 59 77 59 74 Z\" fill=\"#1E293B\"/><path d=\"M55 84 Q64 92 73 84\" stroke=\"#1E293B\" stroke-width=\"3.2\" stroke-linecap=\"round\"/></svg>",
  "logo_moni_mark_inverse": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\" width=\"128\" height=\"128\" fill=\"none\"><rect x=\"4\" y=\"8\" width=\"120\" height=\"116\" rx=\"30\" fill=\"#DBEAFE\"/><rect x=\"4\" y=\"4\" width=\"120\" height=\"114\" rx=\"30\" fill=\"#FFFBF2\"/><circle cx=\"64\" cy=\"64\" r=\"46\" fill=\"#FEF9C3\" opacity=\"0.7\"/><path d=\"M104 16 L106.5 22 L112.5 24.5 L106.5 27 L104 33 L101.5 27 L95.5 24.5 L101.5 22 Z\" fill=\"#F59E0B\"/><path d=\"M35 55 L26 21 C25 15 32 12 37 16 L60 36 Z\" fill=\"#F59E0B\"/><path d=\"M26 21 C25 15 32 12 37 16 L44 22 L31 32 Z\" fill=\"#1E293B\"/><path d=\"M38 50 L34 28 L52 42 Z\" fill=\"#FFFBF2\"/><path d=\"M93 55 L102 21 C103 15 96 12 91 16 L68 36 Z\" fill=\"#F59E0B\"/><path d=\"M102 21 C103 15 96 12 91 16 L84 22 L97 32 Z\" fill=\"#1E293B\"/><path d=\"M90 50 L94 28 L76 42 Z\" fill=\"#FFFBF2\"/><path d=\"M26 67 C26 44 43 32 64 32 C85 32 102 44 102 67 C102 85 88 99 64 99 C40 99 26 85 26 67 Z\" fill=\"#FBBF24\"/><path d=\"M28 71 L20 76 L31 82 Z\" fill=\"#FFFBF2\"/><path d=\"M100 71 L108 76 L97 82 Z\" fill=\"#FFFBF2\"/><path d=\"M28 71 C36 66 46 71 54 74 C60 71 68 71 74 74 C82 71 92 66 100 71 C97 88 84 99 64 99 C44 99 31 88 28 71 Z\" fill=\"#FFFBF2\"/><path d=\"M58 33 L64 24 L70 33 Z\" fill=\"#F59E0B\"/><path d=\"M36 96 C46 104 82 104 92 96 C95 103 91 112 82 114 C72 116 56 116 46 114 C37 112 33 103 36 96 Z\" fill=\"#FB7185\"/><rect x=\"54\" y=\"100\" width=\"20\" height=\"11\" rx=\"5.5\" fill=\"#F43F5E\"/><circle cx=\"47\" cy=\"63\" r=\"14.5\" fill=\"#E0F2FE\" fill-opacity=\"0.65\" stroke=\"#2563EB\" stroke-width=\"4.5\"/><circle cx=\"81\" cy=\"63\" r=\"14.5\" fill=\"#E0F2FE\" fill-opacity=\"0.65\" stroke=\"#2563EB\" stroke-width=\"4.5\"/><path d=\"M61.5 63 Q64 60 66.5 63\" stroke=\"#2563EB\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><circle cx=\"47.5\" cy=\"63\" r=\"5\" fill=\"#1E293B\"/><circle cx=\"49.5\" cy=\"60.8\" r=\"1.9\" fill=\"#FFFFFF\"/><circle cx=\"80.5\" cy=\"63\" r=\"5\" fill=\"#1E293B\"/><circle cx=\"82.5\" cy=\"60.8\" r=\"1.9\" fill=\"#FFFFFF\"/><ellipse cx=\"34\" cy=\"77\" rx=\"5.2\" ry=\"3\" fill=\"#FB7185\" opacity=\"0.55\"/><ellipse cx=\"94\" cy=\"77\" rx=\"5.2\" ry=\"3\" fill=\"#FB7185\" opacity=\"0.55\"/><path d=\"M59 74 C59 71.8 69 71.8 69 74 C69 77 66.2 80 64 80 C61.8 80 59 77 59 74 Z\" fill=\"#1E293B\"/><path d=\"M55 84 Q64 92 73 84\" stroke=\"#1E293B\" stroke-width=\"3.2\" stroke-linecap=\"round\"/></svg>",
  "badges_shelf_6": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 840 120\" width=\"840\" height=\"120\" fill=\"none\"><g transform=\"translate(24, 12)\"><circle cx=\"48\" cy=\"48\" r=\"42\" fill=\"#FFE4E6\"/><circle cx=\"48\" cy=\"48\" r=\"34\" fill=\"#FB7185\"/><path d=\"M48 28 L53 41 L67 42 L56 51 L59 64 L48 57 L37 64 L40 51 L29 42 L43 41 Z\" fill=\"#FACC15\"/></g><g transform=\"translate(160, 12)\"><circle cx=\"48\" cy=\"48\" r=\"42\" fill=\"#DBEAFE\"/><circle cx=\"48\" cy=\"48\" r=\"34\" fill=\"#2563EB\"/><path d=\"M36 42 H52 M44 34 V50\" stroke=\"#FACC15\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><path d=\"M46 60 H62\" stroke=\"#FFFFFF\" stroke-width=\"5.5\" stroke-linecap=\"round\"/></g><g transform=\"translate(296, 12)\"><circle cx=\"48\" cy=\"48\" r=\"42\" fill=\"#D1FAE5\"/><circle cx=\"48\" cy=\"48\" r=\"34\" fill=\"#10B981\"/><path d=\"M30 60 L27 38 L40 48 L48 32 L56 48 L69 38 L66 60 Z\" fill=\"#FACC15\"/></g><g transform=\"translate(432, 12)\" opacity=\"0.45\"><circle cx=\"48\" cy=\"48\" r=\"42\" fill=\"#E2E8F0\"/><circle cx=\"48\" cy=\"48\" r=\"34\" fill=\"#CBD5E1\"/><path d=\"M36 36 L60 60 M60 36 L36 60\" stroke=\"#64748B\" stroke-width=\"6\" stroke-linecap=\"round\"/></g><g transform=\"translate(568, 12)\" opacity=\"0.45\"><circle cx=\"48\" cy=\"48\" r=\"42\" fill=\"#E2E8F0\"/><circle cx=\"48\" cy=\"48\" r=\"34\" fill=\"#CBD5E1\"/><path d=\"M34 48 H62\" stroke=\"#64748B\" stroke-width=\"6\" stroke-linecap=\"round\"/><circle cx=\"48\" cy=\"36\" r=\"4.5\" fill=\"#64748B\"/><circle cx=\"48\" cy=\"60\" r=\"4.5\" fill=\"#64748B\"/></g><g transform=\"translate(704, 12)\" opacity=\"0.45\"><circle cx=\"48\" cy=\"48\" r=\"42\" fill=\"#E2E8F0\"/><circle cx=\"48\" cy=\"48\" r=\"34\" fill=\"#CBD5E1\"/><path d=\"M34 32 H62 L59 52 C58 59 53 62 48 62 C43 62 38 59 37 52 Z\" fill=\"#64748B\"/><rect x=\"40\" y=\"64\" width=\"16\" height=\"5\" rx=\"2.5\" fill=\"#64748B\"/></g></svg>",
  "bookr_emblem_coin": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\" width=\"120\" height=\"120\" fill=\"none\"><circle cx=\"60\" cy=\"62\" r=\"46\" fill=\"#F59E0B\"/><circle cx=\"60\" cy=\"58\" r=\"46\" fill=\"#FACC15\"/><circle cx=\"60\" cy=\"58\" r=\"36\" stroke=\"#FFFBF2\" stroke-width=\"4\" stroke-dasharray=\"140 28\" stroke-linecap=\"round\"/><path d=\"M60 32 L67 48 L84 50 L71 61 L75 78 L60 69 L45 78 L49 61 L36 50 L53 48 Z\" fill=\"#FFFBF2\"/></svg>",
  "bookr_emblem_crown": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 130 110\" width=\"130\" height=\"110\" fill=\"none\"><g transform=\"rotate(-7 65 55)\"><path d=\"M18 84 L12 30 L44 54 L65 18 L86 54 L118 30 L112 84 C112 90 107 94 101 94 H29 C23 94 18 90 18 84 Z\" fill=\"#FACC15\"/><path d=\"M65 18 L86 54 L118 30 L112 84 C112 90 107 94 101 94 H65 V18 Z\" fill=\"#F59E0B\" opacity=\"0.28\"/><circle cx=\"12\" cy=\"28\" r=\"6\" fill=\"#FEF08A\"/><circle cx=\"65\" cy=\"16\" r=\"7\" fill=\"#FEF08A\"/><circle cx=\"118\" cy=\"28\" r=\"6\" fill=\"#FEF08A\"/><rect x=\"26\" y=\"76\" width=\"78\" height=\"9\" rx=\"4.5\" fill=\"#F59E0B\" opacity=\"0.45\"/></g></svg>",
  "bookr_emblem_trophy": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\" width=\"120\" height=\"120\" fill=\"none\"><g transform=\"rotate(6 60 60)\"><path d=\"M30 28 C14 28 10 50 26 58 L34 60\" stroke=\"#FACC15\" stroke-width=\"8\" stroke-linecap=\"round\"/><path d=\"M90 28 C106 28 110 50 94 58 L86 60\" stroke=\"#FACC15\" stroke-width=\"8\" stroke-linecap=\"round\"/><path d=\"M28 18 H92 L87 60 C85 75 74 82 60 82 C46 82 35 75 33 60 Z\" fill=\"#FACC15\"/><path d=\"M66 18 H92 L87 60 C85 74 75 81 62 82 L66 18 Z\" fill=\"#F59E0B\" opacity=\"0.32\"/><path d=\"M60 32 L64 43 L76 44 L67 51 L70 63 L60 56 L50 63 L53 51 L44 44 L56 43 Z\" fill=\"#FFFBF2\"/><rect x=\"52\" y=\"80\" width=\"16\" height=\"16\" fill=\"#F59E0B\"/><rect x=\"36\" y=\"94\" width=\"48\" height=\"12\" rx=\"6\" fill=\"#FACC15\"/></g></svg>",
  "moni_01_welcome": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse cx=\"118\" cy=\"226\" rx=\"56\" ry=\"9\" fill=\"#E2E8F0\"/><path d=\"M148 188 C184 192 214 172 214 142 C214 126 202 120 190 128 C178 136 172 154 152 166 Z\" fill=\"#F59E0B\"/><path d=\"M190 128 C202 120 214 126 214 142 C214 152 208 160 200 166 C194 156 198 148 188 146 C186 138 186 132 190 128 Z\" fill=\"#FFFBF2\"/><rect x=\"88\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"128\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 140 C78 124 94 118 119 118 C144 118 160 124 160 140 L166 196 C166 208 152 214 119 214 C86 214 72 208 72 196 Z\" fill=\"#F59E0B\"/><path d=\"M142 122 C154 126 160 132 160 140 L166 196 C166 205 157 211 142 213 L146 146 Z\" fill=\"#D97706\" opacity=\"0.28\"/><path d=\"M94 144 C94 134 105 130 119 130 C133 130 144 134 144 144 L146 198 C146 205 134 208 119 208 C104 208 92 205 92 198 Z\" fill=\"#FFFBF2\"/><path d=\"M84 142 C64 152 56 172 64 186 C70 194 82 190 86 178 L92 158 Z\" fill=\"#F59E0B\"/><circle cx=\"71\" cy=\"183\" r=\"10\" fill=\"#1E293B\"/><path d=\"M154 142 C176 130 192 106 192 84 C192 74 180 70 174 78 C166 90 156 112 146 126 Z\" fill=\"#F59E0B\"/><circle cx=\"184\" cy=\"78\" r=\"11\" fill=\"#1E293B\"/><path d=\"M202 64 C208 70 209 80 205 88\" stroke=\"#38BDF8\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M212 70 C216 75 216 82 214 87\" stroke=\"#FACC15\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M80 124 C92 134 146 134 158 124 C162 132 160 144 152 148 C136 154 102 154 86 148 C78 144 76 132 80 124 Z\" fill=\"#FB7185\"/><path d=\"M96 142 L84 172 C82 176 86 179 91 178 L108 172 L112 144 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/><path d=\"M72 68 L62 24 C61 17 69 13 75 18 L108 46 Z\" fill=\"#F59E0B\"/><path d=\"M62 24 C61 17 69 13 75 18 L84 26 L67 38 Z\" fill=\"#1E293B\"/><path d=\"M76 62 L71 34 L96 52 Z\" fill=\"#FFFBF2\"/><path d=\"M166 68 L176 24 C177 17 169 13 163 18 L130 46 Z\" fill=\"#F59E0B\"/><path d=\"M176 24 C177 17 169 13 163 18 L154 26 L171 38 Z\" fill=\"#1E293B\"/><path d=\"M162 62 L167 34 L142 52 Z\" fill=\"#FFFBF2\"/><path d=\"M66 86 C66 56 90 42 119 42 C148 42 172 56 172 86 C172 108 154 128 119 128 C84 128 66 108 66 86 Z\" fill=\"#FBBF24\"/><path d=\"M68 92 L58 98 L72 106 Z\" fill=\"#FFFBF2\"/><path d=\"M170 92 L180 98 L166 106 Z\" fill=\"#FFFBF2\"/><path d=\"M68 92 C78 86 92 92 104 96 C112 92 126 92 134 96 C146 92 160 86 170 92 C166 114 148 128 119 128 C90 128 72 114 68 92 Z\" fill=\"#FFFBF2\"/><path d=\"M111 43 L119 32 L127 43 Z\" fill=\"#F59E0B\"/><path d=\"M84 62 Q94 56 104 61\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M134 61 Q144 56 154 62\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 82 Q119 78 125 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><circle cx=\"96\" cy=\"82\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"98\" cy=\"79.5\" r=\"2.2\" fill=\"#FFFFFF\"/><circle cx=\"142\" cy=\"82\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"144\" cy=\"79.5\" r=\"2.2\" fill=\"#FFFFFF\"/><path d=\"M84 74 L89 70\" stroke=\"#FFFFFF\" stroke-width=\"2.5\" stroke-linecap=\"round\"/><path d=\"M132 74 L137 70\" stroke=\"#FFFFFF\" stroke-width=\"2.5\" stroke-linecap=\"round\"/><ellipse cx=\"78\" cy=\"100\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.45\"/><ellipse cx=\"160\" cy=\"100\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.45\"/><path d=\"M112 96 C112 93 126 93 126 96 C126 100 122 104 119 104 C116 104 112 100 112 96 Z\" fill=\"#1E293B\"/><path d=\"M108 110 C112 117 126 117 130 110 Z\" fill=\"#1E293B\"/><path d=\"M113 114 C116 116.5 122 116.5 125 114\" stroke=\"#FB7185\" stroke-width=\"3\" stroke-linecap=\"round\"/></svg>",
  "moni_02_guiding": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse cx=\"116\" cy=\"226\" rx=\"56\" ry=\"9\" fill=\"#E2E8F0\"/><path d=\"M88 188 C52 192 26 174 26 146 C26 130 38 124 48 132 C60 140 66 156 84 166 Z\" fill=\"#F59E0B\"/><path d=\"M48 132 C38 124 26 130 26 146 C26 156 32 164 40 169 C45 159 42 150 51 148 C53 141 53 136 48 132 Z\" fill=\"#FFFBF2\"/><rect x=\"86\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"126\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M76 140 C76 124 92 118 117 118 C142 118 158 124 158 140 L164 196 C164 208 150 214 117 214 C84 214 70 208 70 196 Z\" fill=\"#F59E0B\"/><path d=\"M92 144 C92 134 103 130 117 130 C131 130 142 134 142 144 L144 198 C144 205 132 208 117 208 C102 208 90 205 90 198 Z\" fill=\"#FFFBF2\"/><g transform=\"rotate(-6 184 134)\"><rect x=\"150\" y=\"106\" width=\"74\" height=\"52\" rx=\"12\" fill=\"#FFFFFF\" stroke=\"#2563EB\" stroke-width=\"3.5\"/><rect x=\"150\" y=\"150\" width=\"74\" height=\"8\" rx=\"4\" fill=\"#2563EB\" opacity=\"0.18\"/><rect x=\"162\" y=\"120\" width=\"32\" height=\"6\" rx=\"3\" fill=\"#2563EB\"/><rect x=\"162\" y=\"133\" width=\"48\" height=\"5\" rx=\"2.5\" fill=\"#94A3B8\"/><rect x=\"162\" y=\"143\" width=\"38\" height=\"5\" rx=\"2.5\" fill=\"#CBD5E1\"/></g><path d=\"M148 142 C160 150 170 156 176 154 C182 152 184 144 176 138 L156 128 Z\" fill=\"#F59E0B\"/><circle cx=\"176\" cy=\"146\" r=\"10\" fill=\"#1E293B\"/><path d=\"M84 144 C64 152 54 144 64 132 C76 118 96 124 106 132 Z\" fill=\"#F59E0B\"/><circle cx=\"64\" cy=\"136\" r=\"9.5\" fill=\"#1E293B\"/><path d=\"M78 124 C90 134 144 134 156 124 C160 132 158 144 150 148 C134 154 100 154 84 148 C76 144 74 132 78 124 Z\" fill=\"#FB7185\"/><path d=\"M94 142 L84 170 C82 174 86 177 91 176 L106 170 L110 144 Z\" fill=\"#F43F5E\"/><rect x=\"101\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/><path d=\"M70 68 L60 24 C59 17 67 13 73 18 L106 46 Z\" fill=\"#F59E0B\"/><path d=\"M60 24 C59 17 67 13 73 18 L82 26 L65 38 Z\" fill=\"#1E293B\"/><path d=\"M74 62 L69 34 L94 52 Z\" fill=\"#FFFBF2\"/><path d=\"M164 68 L174 24 C175 17 167 13 161 18 L128 46 Z\" fill=\"#F59E0B\"/><path d=\"M174 24 C175 17 167 13 161 18 L152 26 L169 38 Z\" fill=\"#1E293B\"/><path d=\"M160 62 L165 34 L140 52 Z\" fill=\"#FFFBF2\"/><path d=\"M64 86 C64 56 88 42 117 42 C146 42 170 56 170 86 C170 108 152 128 117 128 C82 128 64 108 64 86 Z\" fill=\"#FBBF24\"/><path d=\"M66 92 L56 98 L70 106 Z\" fill=\"#FFFBF2\"/><path d=\"M168 92 L178 98 L164 106 Z\" fill=\"#FFFBF2\"/><path d=\"M66 92 C76 86 90 92 102 96 C110 92 124 92 132 96 C144 92 158 86 168 92 C164 114 146 128 117 128 C88 128 70 114 66 92 Z\" fill=\"#FFFBF2\"/><path d=\"M109 43 L117 32 L125 43 Z\" fill=\"#F59E0B\"/><path d=\"M82 62 Q92 56 102 61\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M132 61 Q142 56 152 62\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"93\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"141\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M111 82 Q117 78 123 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><circle cx=\"97\" cy=\"82\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"99\" cy=\"79.5\" r=\"2.2\" fill=\"#FFFFFF\"/><circle cx=\"145\" cy=\"82\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"147\" cy=\"79.5\" r=\"2.2\" fill=\"#FFFFFF\"/><ellipse cx=\"76\" cy=\"100\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.45\"/><ellipse cx=\"158\" cy=\"100\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.45\"/><path d=\"M110 96 C110 93 124 93 124 96 C124 100 120 104 117 104 C114 104 110 100 110 96 Z\" fill=\"#1E293B\"/><path d=\"M107 110 Q117 118 128 110\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/></svg>",
  "moni_03_thinking": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse cx=\"118\" cy=\"226\" rx=\"54\" ry=\"9\" fill=\"#E2E8F0\"/><path d=\"M150 190 C184 194 208 176 206 150 C204 136 192 132 182 140 C172 148 166 164 150 172 Z\" fill=\"#F59E0B\"/><path d=\"M182 140 C192 132 204 136 206 150 C206 159 200 166 193 171 C188 162 191 154 182 152 C180 146 180 142 182 140 Z\" fill=\"#FFFBF2\"/><rect x=\"88\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"128\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 140 C78 124 94 118 119 118 C144 118 160 124 160 140 L166 196 C166 208 152 214 119 214 C86 214 72 208 72 196 Z\" fill=\"#F59E0B\"/><path d=\"M94 144 C94 134 105 130 119 130 C133 130 144 134 144 144 L146 198 C146 205 134 208 119 208 C104 208 92 205 92 198 Z\" fill=\"#FFFBF2\"/><path d=\"M84 144 C68 152 70 166 86 164 L106 152 Z\" fill=\"#F59E0B\"/><circle cx=\"105\" cy=\"149\" r=\"9.5\" fill=\"#1E293B\"/><path d=\"M80 124 C92 134 146 134 158 124 C162 132 160 144 152 148 C136 154 102 154 86 148 C78 144 76 132 80 124 Z\" fill=\"#FB7185\"/><path d=\"M96 142 L86 170 C84 174 88 177 93 176 L108 170 L112 144 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/><path d=\"M72 68 L60 26 C59 19 67 15 73 20 L108 46 Z\" fill=\"#F59E0B\"/><path d=\"M60 26 C59 19 67 15 73 20 L82 28 L65 40 Z\" fill=\"#1E293B\"/><path d=\"M76 62 L70 36 L96 52 Z\" fill=\"#FFFBF2\"/><path d=\"M166 68 L178 28 C179 21 171 17 165 22 L130 46 Z\" fill=\"#F59E0B\"/><path d=\"M178 28 C179 21 171 17 165 22 L156 30 L173 41 Z\" fill=\"#1E293B\"/><path d=\"M162 62 L168 38 L142 52 Z\" fill=\"#FFFBF2\"/><path d=\"M66 86 C66 56 90 42 119 42 C148 42 172 56 172 86 C172 108 154 128 119 128 C84 128 66 108 66 86 Z\" fill=\"#FBBF24\"/><path d=\"M68 92 L58 98 L72 106 Z\" fill=\"#FFFBF2\"/><path d=\"M170 92 L180 98 L166 106 Z\" fill=\"#FFFBF2\"/><path d=\"M68 92 C78 86 92 92 104 96 C112 92 126 92 134 96 C146 92 160 86 170 92 C166 114 148 128 119 128 C90 128 72 114 68 92 Z\" fill=\"#FFFBF2\"/><path d=\"M154 138 C184 126 194 84 180 54 C170 34 148 28 134 36 C126 40 128 50 138 50 C150 50 162 56 168 72 C174 90 164 112 146 126 Z\" fill=\"#F59E0B\"/><circle cx=\"134\" cy=\"41\" r=\"10.5\" fill=\"#1E293B\"/><path d=\"M84 64 L104 61\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M134 57 Q144 51 154 58\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 82 Q119 78 125 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><circle cx=\"98\" cy=\"77\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"100\" cy=\"75\" r=\"2.2\" fill=\"#FFFFFF\"/><circle cx=\"146\" cy=\"77\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"148\" cy=\"75\" r=\"2.2\" fill=\"#FFFFFF\"/><ellipse cx=\"78\" cy=\"100\" rx=\"6\" ry=\"3.5\" fill=\"#FB7185\" opacity=\"0.4\"/><ellipse cx=\"160\" cy=\"100\" rx=\"6\" ry=\"3.5\" fill=\"#FB7185\" opacity=\"0.4\"/><path d=\"M112 96 C112 93 126 93 126 96 C126 100 122 104 119 104 C116 104 112 100 112 96 Z\" fill=\"#1E293B\"/><circle cx=\"119\" cy=\"113\" r=\"4.5\" fill=\"#1E293B\"/><circle cx=\"44\" cy=\"48\" r=\"14\" fill=\"#EFF6FF\" stroke=\"#2563EB\" stroke-width=\"2.5\"/><path d=\"M40 44 C40 40.5 48 40.5 48 44 C48 46.5 44 47 44 50\" stroke=\"#2563EB\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"44\" cy=\"54.5\" r=\"1.8\" fill=\"#2563EB\"/><circle cx=\"57\" cy=\"64\" r=\"3.5\" fill=\"#38BDF8\"/></svg>",
  "moni_04_encouraging": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse cx=\"119\" cy=\"226\" rx=\"54\" ry=\"9\" fill=\"#E2E8F0\"/><path d=\"M150 188 C184 192 212 174 210 146 C208 130 196 126 186 134 C174 142 168 158 150 168 Z\" fill=\"#F59E0B\"/><path d=\"M186 134 C196 126 208 130 210 146 C210 156 204 163 196 168 C191 159 194 150 184 148 C182 142 183 137 186 134 Z\" fill=\"#FFFBF2\"/><rect x=\"88\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"128\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 140 C78 124 94 118 119 118 C144 118 160 124 160 140 L166 196 C166 208 152 214 119 214 C86 214 72 208 72 196 Z\" fill=\"#F59E0B\"/><path d=\"M94 144 C94 134 105 130 119 130 C133 130 144 134 144 144 L146 198 C146 205 134 208 119 208 C104 208 92 205 92 198 Z\" fill=\"#FFFBF2\"/><path d=\"M84 140 C60 140 46 128 48 116 C50 108 60 106 66 114 C72 122 80 128 92 132 Z\" fill=\"#F59E0B\"/><circle cx=\"56\" cy=\"116\" r=\"10\" fill=\"#1E293B\"/><path d=\"M154 140 C178 140 192 128 190 116 C188 108 178 106 172 114 C166 122 158 128 146 132 Z\" fill=\"#F59E0B\"/><circle cx=\"182\" cy=\"116\" r=\"10\" fill=\"#1E293B\"/><path d=\"M80 124 C92 134 146 134 158 124 C162 132 160 144 152 148 C136 154 102 154 86 148 C78 144 76 132 80 124 Z\" fill=\"#FB7185\"/><path d=\"M96 142 L86 170 C84 174 88 177 93 176 L108 170 L112 144 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/><path d=\"M72 68 L58 28 C57 21 65 17 71 22 L108 46 Z\" fill=\"#F59E0B\"/><path d=\"M58 28 C57 21 65 17 71 22 L80 30 L64 41 Z\" fill=\"#1E293B\"/><path d=\"M76 62 L69 38 L96 52 Z\" fill=\"#FFFBF2\"/><path d=\"M166 68 L180 28 C181 21 173 17 167 22 L130 46 Z\" fill=\"#F59E0B\"/><path d=\"M180 28 C181 21 173 17 167 22 L158 30 L174 41 Z\" fill=\"#1E293B\"/><path d=\"M162 62 L169 38 L142 52 Z\" fill=\"#FFFBF2\"/><path d=\"M66 86 C66 56 90 42 119 42 C148 42 172 56 172 86 C172 108 154 128 119 128 C84 128 66 108 66 86 Z\" fill=\"#FBBF24\"/><path d=\"M68 92 L58 98 L72 106 Z\" fill=\"#FFFBF2\"/><path d=\"M170 92 L180 98 L166 106 Z\" fill=\"#FFFBF2\"/><path d=\"M68 92 C78 86 92 92 104 96 C112 92 126 92 134 96 C146 92 160 86 170 92 C166 114 148 128 119 128 C90 128 72 114 68 92 Z\" fill=\"#FFFBF2\"/><path d=\"M111 43 L119 32 L127 43 Z\" fill=\"#F59E0B\"/><path d=\"M84 63 Q94 58 104 60\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M134 60 Q144 58 154 63\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 82 Q119 78 125 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"82\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"97.5\" cy=\"79.5\" r=\"2.2\" fill=\"#FFFFFF\"/><circle cx=\"143\" cy=\"82\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"145.5\" cy=\"79.5\" r=\"2.2\" fill=\"#FFFFFF\"/><ellipse cx=\"78\" cy=\"100\" rx=\"7\" ry=\"4\" fill=\"#FB7185\" opacity=\"0.5\"/><ellipse cx=\"160\" cy=\"100\" rx=\"7\" ry=\"4\" fill=\"#FB7185\" opacity=\"0.5\"/><path d=\"M112 96 C112 93 126 93 126 96 C126 100 122 104 119 104 C116 104 112 100 112 96 Z\" fill=\"#1E293B\"/><path d=\"M108 110 Q119 119 130 110\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M196 68 C196 62 204 60 206 66 C208 60 216 62 216 68 C216 75 206 81 206 81 C206 81 196 75 196 68 Z\" fill=\"#FB7185\"/></svg>",
  "moni_05_happy": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse cx=\"119\" cy=\"226\" rx=\"50\" ry=\"8\" fill=\"#E2E8F0\"/><path d=\"M150 184 C188 184 216 160 214 130 C212 114 198 110 188 120 C176 132 170 150 150 164 Z\" fill=\"#F59E0B\"/><path d=\"M188 120 C198 110 212 114 214 130 C214 140 208 148 200 154 C194 145 197 136 187 134 C185 128 185 123 188 120 Z\" fill=\"#FFFBF2\"/><rect x=\"86\" y=\"194\" width=\"22\" height=\"25\" rx=\"11\" fill=\"#1E293B\" transform=\"rotate(-8 97 206)\"/><rect x=\"130\" y=\"194\" width=\"22\" height=\"25\" rx=\"11\" fill=\"#1E293B\" transform=\"rotate(8 141 206)\"/><path d=\"M78 136 C78 120 94 114 119 114 C144 114 160 120 160 136 L166 192 C166 204 152 210 119 210 C86 210 72 204 72 192 Z\" fill=\"#F59E0B\"/><path d=\"M94 140 C94 130 105 126 119 126 C133 126 144 130 144 140 L146 194 C146 201 134 204 119 204 C104 204 92 201 92 194 Z\" fill=\"#FFFBF2\"/><path d=\"M84 138 C60 126 44 104 46 82 C48 72 60 70 66 78 C72 90 80 110 92 124 Z\" fill=\"#F59E0B\"/><circle cx=\"54\" cy=\"78\" r=\"11\" fill=\"#1E293B\"/><rect x=\"53\" y=\"60\" width=\"8\" height=\"16\" rx=\"4\" fill=\"#1E293B\"/><path d=\"M154 138 C178 126 194 104 192 82 C190 72 178 70 172 78 C166 90 158 110 146 124 Z\" fill=\"#F59E0B\"/><circle cx=\"184\" cy=\"78\" r=\"11\" fill=\"#1E293B\"/><rect x=\"177\" y=\"60\" width=\"8\" height=\"16\" rx=\"4\" fill=\"#1E293B\"/><path d=\"M80 120 C92 130 146 130 158 120 C162 128 160 140 152 144 C136 150 102 150 86 144 C78 140 76 128 80 120 Z\" fill=\"#FB7185\"/><path d=\"M96 138 L84 166 C82 170 86 173 91 172 L108 166 L112 140 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"131\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/><path d=\"M72 64 L62 20 C61 13 69 9 75 14 L108 42 Z\" fill=\"#F59E0B\"/><path d=\"M62 20 C61 13 69 9 75 14 L84 22 L67 34 Z\" fill=\"#1E293B\"/><path d=\"M76 58 L71 30 L96 48 Z\" fill=\"#FFFBF2\"/><path d=\"M166 64 L176 20 C177 13 169 9 163 14 L130 42 Z\" fill=\"#F59E0B\"/><path d=\"M176 20 C177 13 169 9 163 14 L154 22 L171 34 Z\" fill=\"#1E293B\"/><path d=\"M162 58 L167 30 L142 48 Z\" fill=\"#FFFBF2\"/><path d=\"M66 82 C66 52 90 38 119 38 C148 38 172 52 172 82 C172 104 154 124 119 124 C84 124 66 104 66 82 Z\" fill=\"#FBBF24\"/><path d=\"M68 88 L58 94 L72 102 Z\" fill=\"#FFFBF2\"/><path d=\"M170 88 L180 94 L166 102 Z\" fill=\"#FFFBF2\"/><path d=\"M68 88 C78 82 92 88 104 92 C112 88 126 88 134 92 C146 88 160 82 170 88 C166 110 148 124 119 124 C90 124 72 110 68 88 Z\" fill=\"#FFFBF2\"/><path d=\"M111 39 L119 28 L127 39 Z\" fill=\"#F59E0B\"/><circle cx=\"95\" cy=\"78\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"78\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 78 Q119 74 125 78\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><path d=\"M87 80 Q95 70 103 80\" stroke=\"#1E293B\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M135 80 Q143 70 151 80\" stroke=\"#1E293B\" stroke-width=\"4\" stroke-linecap=\"round\"/><ellipse cx=\"78\" cy=\"96\" rx=\"7\" ry=\"4\" fill=\"#FB7185\" opacity=\"0.55\"/><ellipse cx=\"160\" cy=\"96\" rx=\"7\" ry=\"4\" fill=\"#FB7185\" opacity=\"0.55\"/><path d=\"M112 92 C112 89 126 89 126 92 C126 96 122 100 119 100 C116 100 112 96 112 92 Z\" fill=\"#1E293B\"/><path d=\"M105 104 C109 116 129 116 133 104 Z\" fill=\"#1E293B\"/><path d=\"M111 111 C115 114.5 123 114.5 127 111\" stroke=\"#FB7185\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M34 40 L38 50 L48 54 L38 58 L34 68 L30 58 L20 54 L30 50 Z\" fill=\"#FACC15\"/><path d=\"M206 34 L209 42 L217 45 L209 48 L206 56 L203 48 L195 45 L203 42 Z\" fill=\"#10B981\"/><path d=\"M196 16 L198 21 L203 23 L198 25 L196 30 L194 25 L189 23 L194 21 Z\" fill=\"#FACC15\"/></svg>",
  "moni_06_champion": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse cx=\"120\" cy=\"228\" rx=\"52\" ry=\"8\" fill=\"#E2E8F0\"/><rect x=\"22\" y=\"34\" width=\"12\" height=\"12\" rx=\"3\" fill=\"#2563EB\" transform=\"rotate(20 28 40)\"/><circle cx=\"40\" cy=\"76\" r=\"5.5\" fill=\"#10B981\"/><path d=\"M206 28 L214 42 L198 42 Z\" fill=\"#FB7185\"/><rect x=\"200\" y=\"68\" width=\"11\" height=\"11\" rx=\"3\" fill=\"#8B5CF6\" transform=\"rotate(-18 205 73)\"/><path d=\"M34 10 L37 17 L44 20 L37 23 L34 30 L31 23 L24 20 L31 17 Z\" fill=\"#FACC15\"/><path d=\"M188 10 L190 15 L195 17 L190 19 L188 24 L186 19 L181 17 L186 15 Z\" fill=\"#38BDF8\"/><path d=\"M150 194 C186 194 212 174 210 146 C208 132 196 128 186 136 C176 146 168 164 150 176 Z\" fill=\"#F59E0B\"/><path d=\"M186 136 C196 128 208 132 210 146 C210 156 204 162 196 168 C191 159 194 150 185 148 C183 142 183 139 186 136 Z\" fill=\"#FFFBF2\"/><rect x=\"88\" y=\"200\" width=\"22\" height=\"24\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"130\" y=\"200\" width=\"22\" height=\"24\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M80 150 C80 134 96 128 120 128 C144 128 160 134 160 150 L166 198 C166 210 152 216 120 216 C88 216 74 210 74 198 Z\" fill=\"#F59E0B\"/><path d=\"M96 154 C96 144 106 140 120 140 C134 140 144 144 144 154 L146 200 C146 207 134 210 120 210 C106 210 94 207 94 200 Z\" fill=\"#FFFBF2\"/><path d=\"M84 148 C46 132 42 74 78 44 C85 38 94 46 86 55 C62 76 64 116 94 134 Z\" fill=\"#F59E0B\"/><path d=\"M156 148 C194 132 198 74 162 44 C155 38 146 46 154 55 C178 76 176 116 146 134 Z\" fill=\"#F59E0B\"/><path d=\"M82 134 C94 144 146 144 158 134 C162 142 160 154 152 158 C136 164 104 164 88 158 C80 154 78 142 82 134 Z\" fill=\"#FB7185\"/><path d=\"M98 152 L88 178 C86 182 90 185 95 184 L110 178 L114 154 Z\" fill=\"#F43F5E\"/><rect x=\"104\" y=\"145\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/><path d=\"M80 94 L72 60 C71 54 78 51 83 55 L110 76 Z\" fill=\"#F59E0B\"/><path d=\"M72 60 C71 54 78 51 83 55 L90 61 L76 70 Z\" fill=\"#1E293B\"/><path d=\"M84 88 L80 68 L100 80 Z\" fill=\"#FFFBF2\"/><path d=\"M160 94 L168 60 C169 54 162 51 157 55 L130 76 Z\" fill=\"#F59E0B\"/><path d=\"M168 60 C169 54 162 51 157 55 L150 61 L164 70 Z\" fill=\"#1E293B\"/><path d=\"M156 88 L160 68 L140 80 Z\" fill=\"#FFFBF2\"/><path d=\"M74 106 C74 82 94 70 120 70 C146 70 166 82 166 106 C166 125 150 142 120 142 C90 142 74 125 74 106 Z\" fill=\"#FBBF24\"/><path d=\"M76 112 C86 106 98 112 108 116 C115 112 125 112 132 116 C142 112 154 106 164 112 C160 129 146 142 120 142 C94 142 80 129 76 112 Z\" fill=\"#FFFBF2\"/><circle cx=\"99\" cy=\"102\" r=\"15.5\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5\"/><circle cx=\"141\" cy=\"102\" r=\"15.5\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5\"/><path d=\"M114.5 102 Q120 98 125.5 102\" stroke=\"#2563EB\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M91 104 Q99 94 107 104\" stroke=\"#1E293B\" stroke-width=\"3.8\" stroke-linecap=\"round\"/><path d=\"M133 104 Q141 94 149 104\" stroke=\"#1E293B\" stroke-width=\"3.8\" stroke-linecap=\"round\"/><ellipse cx=\"84\" cy=\"117\" rx=\"6\" ry=\"3.5\" fill=\"#FB7185\" opacity=\"0.55\"/><ellipse cx=\"156\" cy=\"117\" rx=\"6\" ry=\"3.5\" fill=\"#FB7185\" opacity=\"0.55\"/><path d=\"M114 113 C114 110.5 126 110.5 126 113 C126 116.5 122.5 120 120 120 C117.5 120 114 116.5 114 113 Z\" fill=\"#1E293B\"/><path d=\"M108 124 C112 134 128 134 132 124 Z\" fill=\"#1E293B\"/><path d=\"M113 131 C116 134 124 134 127 131\" stroke=\"#FB7185\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M98 20 C82 20 76 38 89 45 L97 47\" stroke=\"#F59E0B\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M142 20 C158 20 164 38 151 45 L143 47\" stroke=\"#F59E0B\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M95 12 H145 L141 44 C139 55 130 60 120 60 C110 60 101 55 99 44 Z\" fill=\"#FACC15\"/><path d=\"M126 12 H145 L141 44 C139 54 131 59 122 60 L126 12 Z\" fill=\"#F59E0B\" opacity=\"0.35\"/><path d=\"M120 22 L123 30 L131 30 L125 35 L127 43 L120 38 L113 43 L115 35 L109 30 L117 30 Z\" fill=\"#FFFBF2\"/><rect x=\"115\" y=\"58\" width=\"10\" height=\"8\" fill=\"#F59E0B\"/><rect x=\"104\" y=\"64\" width=\"32\" height=\"7\" rx=\"3.5\" fill=\"#D97706\"/><circle cx=\"84\" cy=\"45\" r=\"9.5\" fill=\"#1E293B\"/><circle cx=\"156\" cy=\"45\" r=\"9.5\" fill=\"#1E293B\"/></svg>",
  "moni_07_cheerful": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse class=\"moni-shadow\" cx=\"119\" cy=\"226\" rx=\"54\" ry=\"9\" fill=\"#E2E8F0\"/><g class=\"moni-tail\"><path d=\"M148 188 C184 192 214 172 212 142 C210 126 198 122 188 130 C176 138 170 156 150 168 Z\" fill=\"#F59E0B\"/><path d=\"M188 130 C198 122 210 126 212 142 C212 152 206 160 198 166 C192 156 196 148 186 146 C184 139 184 134 188 130 Z\" fill=\"#FFFBF2\"/></g><g class=\"moni-body\"><rect x=\"88\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"128\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 140 C78 124 94 118 119 118 C144 118 160 124 160 140 L166 196 C166 208 152 214 119 214 C86 214 72 208 72 196 Z\" fill=\"#F59E0B\"/><path d=\"M142 122 C154 126 160 132 160 140 L166 196 C166 205 157 211 142 213 L146 146 Z\" fill=\"#D97706\" opacity=\"0.28\"/><path d=\"M94 144 C94 134 105 130 119 130 C133 130 144 134 144 144 L146 198 C146 205 134 208 119 208 C104 208 92 205 92 198 Z\" fill=\"#FFFBF2\"/><g class=\"moni-arms\"><path d=\"M84 142 C64 152 58 172 68 184 C74 190 84 186 88 174 L94 156 Z\" fill=\"#F59E0B\"/><circle cx=\"74\" cy=\"180\" r=\"10\" fill=\"#1E293B\"/><path d=\"M154 142 C174 152 180 172 170 184 C164 190 154 186 150 174 L144 156 Z\" fill=\"#F59E0B\"/><circle cx=\"164\" cy=\"180\" r=\"10\" fill=\"#1E293B\"/></g><path d=\"M80 124 C92 134 146 134 158 124 C162 132 160 144 152 148 C136 154 102 154 86 148 C78 144 76 132 80 124 Z\" fill=\"#FB7185\"/><path d=\"M96 142 L84 172 C82 176 86 179 91 178 L108 172 L112 144 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/></g><g class=\"moni-head\"><path d=\"M72 68 L62 24 C61 17 69 13 75 18 L108 46 Z\" fill=\"#F59E0B\"/><path d=\"M62 24 C61 17 69 13 75 18 L84 26 L67 38 Z\" fill=\"#1E293B\"/><path d=\"M76 62 L71 34 L96 52 Z\" fill=\"#FFFBF2\"/><path d=\"M166 68 L176 24 C177 17 169 13 163 18 L130 46 Z\" fill=\"#F59E0B\"/><path d=\"M176 24 C177 17 169 13 163 18 L154 26 L171 38 Z\" fill=\"#1E293B\"/><path d=\"M162 62 L167 34 L142 52 Z\" fill=\"#FFFBF2\"/><path d=\"M66 86 C66 56 90 42 119 42 C148 42 172 56 172 86 C172 108 154 128 119 128 C84 128 66 108 66 86 Z\" fill=\"#FBBF24\"/><path d=\"M68 92 L58 98 L72 106 Z\" fill=\"#FFFBF2\"/><path d=\"M170 92 L180 98 L166 106 Z\" fill=\"#FFFBF2\"/><path d=\"M68 92 C78 86 92 92 104 96 C112 92 126 92 134 96 C146 92 160 86 170 92 C166 114 148 128 119 128 C90 128 72 114 68 92 Z\" fill=\"#FFFBF2\"/><path d=\"M111 43 L119 32 L127 43 Z\" fill=\"#F59E0B\"/><path d=\"M84 61 Q94 55 104 60\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M134 60 Q144 55 154 61\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 82 Q119 78 125 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><g class=\"moni-eyes\"><circle cx=\"95\" cy=\"82\" r=\"6.5\" fill=\"#1E293B\"/><circle cx=\"97.5\" cy=\"79\" r=\"2.4\" fill=\"#FFFFFF\"/><circle cx=\"92.5\" cy=\"84.5\" r=\"1.1\" fill=\"#FFFFFF\"/><circle cx=\"143\" cy=\"82\" r=\"6.5\" fill=\"#1E293B\"/><circle cx=\"145.5\" cy=\"79\" r=\"2.4\" fill=\"#FFFFFF\"/><circle cx=\"140.5\" cy=\"84.5\" r=\"1.1\" fill=\"#FFFFFF\"/></g><ellipse cx=\"78\" cy=\"100\" rx=\"7\" ry=\"4\" fill=\"#FB7185\" opacity=\"0.5\"/><ellipse cx=\"160\" cy=\"100\" rx=\"7\" ry=\"4\" fill=\"#FB7185\" opacity=\"0.5\"/><path d=\"M112 96 C112 93 126 93 126 96 C126 100 122 104 119 104 C116 104 112 100 112 96 Z\" fill=\"#1E293B\"/><path d=\"M105 108 Q119 120 133 108\" stroke=\"#1E293B\" stroke-width=\"3.8\" stroke-linecap=\"round\"/></g><g class=\"moni-fx\"><path d=\"M196 42 L199 49 L206 52 L199 55 L196 62 L193 55 L186 52 L193 49 Z\" fill=\"#FACC15\"/></g></svg>",
  "moni_08_overjoyed": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse class=\"moni-shadow\" cx=\"119\" cy=\"227\" rx=\"44\" ry=\"7\" fill=\"#E2E8F0\"/><g class=\"moni-tail\"><path d=\"M150 176 C190 174 218 148 214 118 C212 104 198 100 188 110 C176 122 170 142 150 156 Z\" fill=\"#F59E0B\"/><path d=\"M188 110 C198 100 212 104 214 118 C214 128 208 136 200 142 C194 133 197 124 187 122 C185 116 185 113 188 110 Z\" fill=\"#FFFBF2\"/></g><g class=\"moni-body\"><rect x=\"82\" y=\"186\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\" transform=\"rotate(-18 93 199)\"/><rect x=\"134\" y=\"186\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\" transform=\"rotate(18 145 199)\"/><path d=\"M78 130 C78 114 94 108 119 108 C144 108 160 114 160 130 L166 184 C166 196 152 202 119 202 C86 202 72 196 72 184 Z\" fill=\"#F59E0B\"/><path d=\"M94 134 C94 124 105 120 119 120 C133 120 144 124 144 134 L146 186 C146 193 134 196 119 196 C104 196 92 193 92 186 Z\" fill=\"#FFFBF2\"/><g class=\"moni-arms\"><path d=\"M84 132 C54 116 38 90 42 66 C44 56 56 54 62 64 C68 78 78 102 92 118 Z\" fill=\"#F59E0B\"/><circle cx=\"50\" cy=\"62\" r=\"11\" fill=\"#1E293B\"/><path d=\"M154 132 C184 116 200 90 196 66 C194 56 182 54 176 64 C170 78 160 102 146 118 Z\" fill=\"#F59E0B\"/><circle cx=\"188\" cy=\"62\" r=\"11\" fill=\"#1E293B\"/></g><path d=\"M80 114 C92 124 146 124 158 114 C162 122 160 134 152 138 C136 144 102 144 86 138 C78 134 76 122 80 114 Z\" fill=\"#FB7185\"/><path d=\"M96 132 L82 158 C80 162 84 166 89 165 L108 158 L112 134 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"125\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/></g><g class=\"moni-head\"><path d=\"M72 58 L60 14 C59 7 67 3 73 8 L108 36 Z\" fill=\"#F59E0B\"/><path d=\"M60 14 C59 7 67 3 73 8 L82 16 L65 28 Z\" fill=\"#1E293B\"/><path d=\"M76 52 L70 24 L96 42 Z\" fill=\"#FFFBF2\"/><path d=\"M166 58 L178 14 C179 7 171 3 165 8 L130 36 Z\" fill=\"#F59E0B\"/><path d=\"M178 14 C179 7 171 3 165 8 L156 16 L173 28 Z\" fill=\"#1E293B\"/><path d=\"M162 52 L168 24 L142 42 Z\" fill=\"#FFFBF2\"/><path d=\"M66 76 C66 46 90 32 119 32 C148 32 172 46 172 76 C172 98 154 118 119 118 C84 118 66 98 66 76 Z\" fill=\"#FBBF24\"/><path d=\"M68 82 L58 88 L72 96 Z\" fill=\"#FFFBF2\"/><path d=\"M170 82 L180 88 L166 96 Z\" fill=\"#FFFBF2\"/><path d=\"M68 82 C78 76 92 82 104 86 C112 82 126 82 134 86 C146 82 160 76 170 82 C166 104 148 118 119 118 C90 118 72 104 68 82 Z\" fill=\"#FFFBF2\"/><path d=\"M111 33 L119 22 L127 33 Z\" fill=\"#F59E0B\"/><circle cx=\"95\" cy=\"72\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"72\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 72 Q119 68 125 72\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><g class=\"moni-eyes\"><path d=\"M85 75 Q95 62 105 75\" stroke=\"#1E293B\" stroke-width=\"4.2\" stroke-linecap=\"round\"/><path d=\"M133 75 Q143 62 153 75\" stroke=\"#1E293B\" stroke-width=\"4.2\" stroke-linecap=\"round\"/></g><ellipse cx=\"78\" cy=\"91\" rx=\"7.5\" ry=\"4.5\" fill=\"#FB7185\" opacity=\"0.6\"/><ellipse cx=\"160\" cy=\"91\" rx=\"7.5\" ry=\"4.5\" fill=\"#FB7185\" opacity=\"0.6\"/><path d=\"M112 86 C112 83 126 83 126 86 C126 90 122 94 119 94 C116 94 112 90 112 86 Z\" fill=\"#1E293B\"/><path d=\"M102 97 C106 114 132 114 136 97 Z\" fill=\"#1E293B\"/><path d=\"M109 107 C114 112 124 112 129 107\" stroke=\"#FB7185\" stroke-width=\"4.5\" stroke-linecap=\"round\"/></g><g class=\"moni-fx\"><path d=\"M28 24 L32 34 L42 38 L32 42 L28 52 L24 42 L14 38 L24 34 Z\" fill=\"#FACC15\"/><path d=\"M210 22 L214 31 L223 35 L214 39 L210 48 L206 39 L197 35 L206 31 Z\" fill=\"#10B981\"/><circle cx=\"34\" cy=\"94\" r=\"5\" fill=\"#38BDF8\"/><circle cx=\"208\" cy=\"86\" r=\"5.5\" fill=\"#FB7185\"/><path d=\"M119 4 L121.5 10 L127.5 12.5 L121.5 15 L119 21 L116.5 15 L110.5 12.5 L116.5 10 Z\" fill=\"#FACC15\"/></g></svg>",
  "moni_09_proud": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse class=\"moni-shadow\" cx=\"116\" cy=\"226\" rx=\"54\" ry=\"9\" fill=\"#E2E8F0\"/><g class=\"moni-tail\"><path d=\"M88 188 C52 192 26 172 28 144 C30 128 42 124 52 132 C64 140 70 156 88 168 Z\" fill=\"#F59E0B\"/><path d=\"M52 132 C42 124 30 128 28 144 C28 154 34 162 42 168 C48 158 44 150 54 148 C56 141 56 136 52 132 Z\" fill=\"#FFFBF2\"/></g><g class=\"moni-body\"><rect x=\"86\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"126\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M76 140 C76 124 92 118 117 118 C142 118 158 124 158 140 L164 196 C164 208 150 214 117 214 C84 214 70 208 70 196 Z\" fill=\"#F59E0B\"/><path d=\"M92 144 C92 134 103 130 117 130 C131 130 142 134 142 144 L144 198 C144 205 132 208 117 208 C102 208 90 205 90 198 Z\" fill=\"#FFFBF2\"/><g class=\"moni-arms\"><path d=\"M82 142 C58 148 54 168 74 176 L88 172 C76 164 76 156 90 152 Z\" fill=\"#F59E0B\"/><circle cx=\"84\" cy=\"173\" r=\"9.5\" fill=\"#1E293B\"/><path d=\"M152 146 C174 146 196 136 198 118 C198 108 188 104 180 112 C172 120 162 128 146 132 Z\" fill=\"#F59E0B\"/><rect x=\"180\" y=\"106\" width=\"24\" height=\"22\" rx=\"10\" fill=\"#1E293B\"/><rect x=\"185\" y=\"84\" width=\"11\" height=\"26\" rx=\"5.5\" fill=\"#1E293B\"/></g><path d=\"M78 124 C90 134 144 134 156 124 C160 132 158 144 150 148 C134 154 100 154 84 148 C76 144 74 132 78 124 Z\" fill=\"#FB7185\"/><path d=\"M94 142 L82 172 C80 176 84 179 89 178 L106 172 L110 144 Z\" fill=\"#F43F5E\"/><rect x=\"101\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/></g><g class=\"moni-head\"><path d=\"M70 68 L60 24 C59 17 67 13 73 18 L106 46 Z\" fill=\"#F59E0B\"/><path d=\"M60 24 C59 17 67 13 73 18 L82 26 L65 38 Z\" fill=\"#1E293B\"/><path d=\"M74 62 L69 34 L94 52 Z\" fill=\"#FFFBF2\"/><path d=\"M164 68 L174 24 C175 17 167 13 161 18 L128 46 Z\" fill=\"#F59E0B\"/><path d=\"M174 24 C175 17 167 13 161 18 L152 26 L169 38 Z\" fill=\"#1E293B\"/><path d=\"M160 62 L165 34 L140 52 Z\" fill=\"#FFFBF2\"/><path d=\"M64 86 C64 56 88 42 117 42 C146 42 170 56 170 86 C170 108 152 128 117 128 C82 128 64 108 64 86 Z\" fill=\"#FBBF24\"/><path d=\"M66 92 L56 98 L70 106 Z\" fill=\"#FFFBF2\"/><path d=\"M168 92 L178 98 L164 106 Z\" fill=\"#FFFBF2\"/><path d=\"M66 92 C76 86 90 92 102 96 C110 92 124 92 132 96 C144 92 158 86 168 92 C164 114 146 128 117 128 C88 128 70 114 66 92 Z\" fill=\"#FFFBF2\"/><path d=\"M109 43 L117 32 L125 43 Z\" fill=\"#F59E0B\"/><path d=\"M82 60 Q92 54 102 58\" stroke=\"#1E293B\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><path d=\"M132 58 Q142 54 152 60\" stroke=\"#1E293B\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><circle cx=\"93\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"141\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M111 82 Q117 78 123 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><g class=\"moni-eyes\"><path d=\"M85 83 Q93 74 101 83\" stroke=\"#1E293B\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M133 83 Q141 74 149 83\" stroke=\"#1E293B\" stroke-width=\"4\" stroke-linecap=\"round\"/></g><ellipse cx=\"76\" cy=\"100\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.5\"/><ellipse cx=\"158\" cy=\"100\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.5\"/><path d=\"M110 96 C110 93 124 93 124 96 C124 100 120 104 117 104 C114 104 110 100 110 96 Z\" fill=\"#1E293B\"/><path d=\"M106 108 C111 116 125 116 131 107\" stroke=\"#1E293B\" stroke-width=\"3.8\" stroke-linecap=\"round\"/></g><g class=\"moni-fx\"><path d=\"M206 62 L209 70 L217 73 L209 76 L206 84 L203 76 L195 73 L203 70 Z\" fill=\"#FACC15\"/><path d=\"M214 96 L222 92\" stroke=\"#38BDF8\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M216 110 L224 110\" stroke=\"#FACC15\" stroke-width=\"3.5\" stroke-linecap=\"round\"/></g></svg>",
  "moni_10_curious": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse class=\"moni-shadow\" cx=\"118\" cy=\"226\" rx=\"54\" ry=\"9\" fill=\"#E2E8F0\"/><g class=\"moni-tail\"><path d=\"M148 188 C184 192 210 174 208 148 C206 134 194 130 184 138 C174 146 168 162 150 170 Z\" fill=\"#F59E0B\"/><path d=\"M184 138 C194 130 206 134 208 148 C208 157 202 164 195 169 C190 160 193 152 184 150 C182 144 182 140 184 138 Z\" fill=\"#FFFBF2\"/></g><g class=\"moni-body\"><rect x=\"88\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"128\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 140 C78 124 94 118 119 118 C144 118 160 124 160 140 L166 196 C166 208 152 214 119 214 C86 214 72 208 72 196 Z\" fill=\"#F59E0B\"/><path d=\"M94 144 C94 134 105 130 119 130 C133 130 144 134 144 144 L146 198 C146 205 134 208 119 208 C104 208 92 205 92 198 Z\" fill=\"#FFFBF2\"/><g class=\"moni-arms\"><path d=\"M84 144 C64 152 60 170 70 180 C76 186 86 182 90 170 L94 154 Z\" fill=\"#F59E0B\"/><circle cx=\"76\" cy=\"176\" r=\"9.5\" fill=\"#1E293B\"/><path d=\"M154 144 C174 152 178 170 168 180 C162 186 152 182 148 170 L144 154 Z\" fill=\"#F59E0B\"/><circle cx=\"162\" cy=\"176\" r=\"9.5\" fill=\"#1E293B\"/></g><path d=\"M80 124 C92 134 146 134 158 124 C162 132 160 144 152 148 C136 154 102 154 86 148 C78 144 76 132 80 124 Z\" fill=\"#FB7185\"/><path d=\"M96 142 L84 172 C82 176 86 179 91 178 L108 172 L112 144 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/></g><g class=\"moni-head\" transform=\"rotate(-11 119 110)\"><path d=\"M72 68 L60 24 C59 17 67 13 73 18 L108 46 Z\" fill=\"#F59E0B\"/><path d=\"M60 24 C59 17 67 13 73 18 L82 26 L65 38 Z\" fill=\"#1E293B\"/><path d=\"M76 62 L70 34 L96 52 Z\" fill=\"#FFFBF2\"/><path d=\"M166 70 L182 32 C184 25 176 20 170 25 L132 48 Z\" fill=\"#F59E0B\"/><path d=\"M182 32 C184 25 176 20 170 25 L161 32 L176 44 Z\" fill=\"#1E293B\"/><path d=\"M162 64 L170 40 L144 54 Z\" fill=\"#FFFBF2\"/><path d=\"M66 86 C66 56 90 42 119 42 C148 42 172 56 172 86 C172 108 154 128 119 128 C84 128 66 108 66 86 Z\" fill=\"#FBBF24\"/><path d=\"M68 92 L58 98 L72 106 Z\" fill=\"#FFFBF2\"/><path d=\"M170 92 L180 98 L166 106 Z\" fill=\"#FFFBF2\"/><path d=\"M68 92 C78 86 92 92 104 96 C112 92 126 92 134 96 C146 92 160 86 170 92 C166 114 148 128 119 128 C90 128 72 114 68 92 Z\" fill=\"#FFFBF2\"/><path d=\"M111 43 L119 32 L127 43 Z\" fill=\"#F59E0B\"/><path d=\"M84 58 Q94 50 104 57\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M134 62 Q144 60 154 64\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 82 Q119 78 125 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><g class=\"moni-eyes\"><circle cx=\"96\" cy=\"82\" r=\"6.2\" fill=\"#1E293B\"/><circle cx=\"98.5\" cy=\"79.5\" r=\"2.3\" fill=\"#FFFFFF\"/><circle cx=\"144\" cy=\"82\" r=\"6.2\" fill=\"#1E293B\"/><circle cx=\"146.5\" cy=\"79.5\" r=\"2.3\" fill=\"#FFFFFF\"/></g><ellipse cx=\"78\" cy=\"100\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.45\"/><ellipse cx=\"160\" cy=\"100\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.45\"/><path d=\"M112 96 C112 93 126 93 126 96 C126 100 122 104 119 104 C116 104 112 100 112 96 Z\" fill=\"#1E293B\"/><circle cx=\"119\" cy=\"112\" r=\"4\" fill=\"#1E293B\"/></g><g class=\"moni-fx\"><circle cx=\"196\" cy=\"48\" r=\"16\" fill=\"#EFF6FF\" stroke=\"#2563EB\" stroke-width=\"2.8\"/><path d=\"M191 44 C191 39.5 201 39.5 201 44 C201 47 196 47.5 196 51\" stroke=\"#2563EB\" stroke-width=\"3.2\" stroke-linecap=\"round\"/><circle cx=\"196\" cy=\"56\" r=\"2\" fill=\"#2563EB\"/><circle cx=\"180\" cy=\"66\" r=\"3.5\" fill=\"#38BDF8\"/></g></svg>",
  "moni_11_chin_think": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse class=\"moni-shadow\" cx=\"119\" cy=\"226\" rx=\"54\" ry=\"9\" fill=\"#E2E8F0\"/><g class=\"moni-tail\"><path d=\"M150 190 C184 194 208 176 206 150 C204 136 192 132 182 140 C172 148 166 164 150 172 Z\" fill=\"#F59E0B\"/><path d=\"M182 140 C192 132 204 136 206 150 C206 159 200 166 193 171 C188 162 191 154 182 152 C180 146 180 142 182 140 Z\" fill=\"#FFFBF2\"/></g><g class=\"moni-body\"><rect x=\"88\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"128\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 140 C78 124 94 118 119 118 C144 118 160 124 160 140 L166 196 C166 208 152 214 119 214 C86 214 72 208 72 196 Z\" fill=\"#F59E0B\"/><path d=\"M94 144 C94 134 105 130 119 130 C133 130 144 134 144 144 L146 198 C146 205 134 208 119 208 C104 208 92 205 92 198 Z\" fill=\"#FFFBF2\"/><path d=\"M80 124 C92 134 146 134 158 124 C162 132 160 144 152 148 C136 154 102 154 86 148 C78 144 76 132 80 124 Z\" fill=\"#FB7185\"/><path d=\"M96 142 L86 170 C84 174 88 177 93 176 L108 170 L112 144 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/></g><g class=\"moni-head\"><path d=\"M72 68 L62 24 C61 17 69 13 75 18 L108 46 Z\" fill=\"#F59E0B\"/><path d=\"M62 24 C61 17 69 13 75 18 L84 26 L67 38 Z\" fill=\"#1E293B\"/><path d=\"M76 62 L71 34 L96 52 Z\" fill=\"#FFFBF2\"/><path d=\"M166 68 L176 24 C177 17 169 13 163 18 L130 46 Z\" fill=\"#F59E0B\"/><path d=\"M176 24 C177 17 169 13 163 18 L154 26 L171 38 Z\" fill=\"#1E293B\"/><path d=\"M162 62 L167 34 L142 52 Z\" fill=\"#FFFBF2\"/><path d=\"M66 86 C66 56 90 42 119 42 C148 42 172 56 172 86 C172 108 154 128 119 128 C84 128 66 108 66 86 Z\" fill=\"#FBBF24\"/><path d=\"M68 92 L58 98 L72 106 Z\" fill=\"#FFFBF2\"/><path d=\"M170 92 L180 98 L166 106 Z\" fill=\"#FFFBF2\"/><path d=\"M68 92 C78 86 92 92 104 96 C112 92 126 92 134 96 C146 92 160 86 170 92 C166 114 148 128 119 128 C90 128 72 114 68 92 Z\" fill=\"#FFFBF2\"/><path d=\"M111 43 L119 32 L127 43 Z\" fill=\"#F59E0B\"/><path d=\"M84 63 L104 62\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M134 57 Q144 52 154 58\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 82 Q119 78 125 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><g class=\"moni-eyes\"><circle cx=\"99\" cy=\"77\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"101\" cy=\"75\" r=\"2.2\" fill=\"#FFFFFF\"/><circle cx=\"147\" cy=\"77\" r=\"6\" fill=\"#1E293B\"/><circle cx=\"149\" cy=\"75\" r=\"2.2\" fill=\"#FFFFFF\"/></g><ellipse cx=\"78\" cy=\"100\" rx=\"6\" ry=\"3.5\" fill=\"#FB7185\" opacity=\"0.4\"/><ellipse cx=\"160\" cy=\"100\" rx=\"6\" ry=\"3.5\" fill=\"#FB7185\" opacity=\"0.4\"/><path d=\"M112 96 C112 93 126 93 126 96 C126 100 122 104 119 104 C116 104 112 100 112 96 Z\" fill=\"#1E293B\"/><path d=\"M112 111 L126 111\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/></g><g class=\"moni-arms\"><path d=\"M84 152 C72 162 84 176 118 176 L146 174 C154 174 156 162 146 160 L102 158 Z\" fill=\"#F59E0B\"/><circle cx=\"148\" cy=\"167\" r=\"9\" fill=\"#1E293B\"/><path d=\"M154 156 C168 156 172 140 156 130 L132 122 C124 120 120 130 128 136 L146 148 Z\" fill=\"#F59E0B\"/><circle cx=\"127\" cy=\"126\" r=\"10\" fill=\"#1E293B\"/></g><g class=\"moni-fx\"><circle cx=\"52\" cy=\"64\" r=\"4\" fill=\"#38BDF8\"/><circle cx=\"42\" cy=\"52\" r=\"6\" fill=\"#38BDF8\" opacity=\"0.75\"/><rect x=\"18\" y=\"20\" width=\"44\" height=\"24\" rx=\"12\" fill=\"#EFF6FF\" stroke=\"#2563EB\" stroke-width=\"2.5\"/><circle cx=\"30\" cy=\"32\" r=\"2.8\" fill=\"#2563EB\"/><circle cx=\"40\" cy=\"32\" r=\"2.8\" fill=\"#2563EB\"/><circle cx=\"50\" cy=\"32\" r=\"2.8\" fill=\"#2563EB\"/></g></svg>",
  "moni_12_surprised": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse class=\"moni-shadow\" cx=\"119\" cy=\"227\" rx=\"48\" ry=\"8\" fill=\"#E2E8F0\"/><g class=\"moni-tail\"><path d=\"M150 184 C188 184 214 160 212 130 C210 114 198 110 188 120 C176 130 170 148 150 162 Z\" fill=\"#F59E0B\"/><path d=\"M188 120 C198 110 210 114 212 130 C212 140 206 148 198 154 C192 145 195 136 185 134 C183 128 183 123 188 120 Z\" fill=\"#FFFBF2\"/></g><g class=\"moni-body\"><rect x=\"86\" y=\"192\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"130\" y=\"192\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 134 C78 118 94 112 119 112 C144 112 160 118 160 134 L166 190 C166 202 152 208 119 208 C86 208 72 202 72 190 Z\" fill=\"#F59E0B\"/><path d=\"M94 138 C94 128 105 124 119 124 C133 124 144 128 144 138 L146 192 C146 199 134 202 119 202 C104 202 92 199 92 192 Z\" fill=\"#FFFBF2\"/><g class=\"moni-arms\"><path d=\"M84 142 C60 142 48 126 54 112 C58 104 68 104 72 114 C76 124 84 130 94 134 Z\" fill=\"#F59E0B\"/><circle cx=\"60\" cy=\"112\" r=\"10.5\" fill=\"#1E293B\"/><path d=\"M154 142 C178 142 190 126 184 112 C180 104 170 104 166 114 C162 124 154 130 144 134 Z\" fill=\"#F59E0B\"/><circle cx=\"178\" cy=\"112\" r=\"10.5\" fill=\"#1E293B\"/></g><path d=\"M80 118 C92 128 146 128 158 118 C162 126 160 138 152 142 C136 148 102 148 86 142 C78 138 76 126 80 118 Z\" fill=\"#FB7185\"/><path d=\"M96 136 L84 166 C82 170 86 173 91 172 L108 166 L112 138 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"129\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/></g><g class=\"moni-head\"><path d=\"M72 62 L64 14 C64 7 72 4 78 10 L108 40 Z\" fill=\"#F59E0B\"/><path d=\"M64 14 C64 7 72 4 78 10 L86 18 L68 30 Z\" fill=\"#1E293B\"/><path d=\"M76 56 L72 26 L96 46 Z\" fill=\"#FFFBF2\"/><path d=\"M166 62 L174 14 C174 7 166 4 160 10 L130 40 Z\" fill=\"#F59E0B\"/><path d=\"M174 14 C174 7 166 4 160 10 L152 18 L170 30 Z\" fill=\"#1E293B\"/><path d=\"M162 56 L166 26 L142 46 Z\" fill=\"#FFFBF2\"/><path d=\"M66 80 C66 50 90 36 119 36 C148 36 172 50 172 80 C172 102 154 122 119 122 C84 122 66 102 66 80 Z\" fill=\"#FBBF24\"/><path d=\"M68 86 L58 92 L72 100 Z\" fill=\"#FFFBF2\"/><path d=\"M170 86 L180 92 L166 100 Z\" fill=\"#FFFBF2\"/><path d=\"M68 86 C78 80 92 86 104 90 C112 86 126 86 134 90 C146 86 160 80 170 86 C166 108 148 122 119 122 C90 122 72 108 68 86 Z\" fill=\"#FFFBF2\"/><path d=\"M111 37 L119 25 L127 37 Z\" fill=\"#F59E0B\"/><path d=\"M83 51 Q94 42 105 51\" stroke=\"#1E293B\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><path d=\"M133 51 Q144 42 155 51\" stroke=\"#1E293B\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"76\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.55\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"76\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.55\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 76 Q119 72 125 76\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><g class=\"moni-eyes\"><circle cx=\"95\" cy=\"76\" r=\"9.5\" fill=\"#FFFFFF\"/><circle cx=\"95\" cy=\"76\" r=\"5\" fill=\"#1E293B\"/><circle cx=\"97\" cy=\"74\" r=\"1.8\" fill=\"#FFFFFF\"/><circle cx=\"143\" cy=\"76\" r=\"9.5\" fill=\"#FFFFFF\"/><circle cx=\"143\" cy=\"76\" r=\"5\" fill=\"#1E293B\"/><circle cx=\"145\" cy=\"74\" r=\"1.8\" fill=\"#FFFFFF\"/></g><ellipse cx=\"78\" cy=\"95\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.5\"/><ellipse cx=\"160\" cy=\"95\" rx=\"6.5\" ry=\"3.8\" fill=\"#FB7185\" opacity=\"0.5\"/><path d=\"M112 90 C112 87 126 87 126 90 C126 94 122 98 119 98 C116 98 112 94 112 90 Z\" fill=\"#1E293B\"/><ellipse cx=\"119\" cy=\"109\" rx=\"6.5\" ry=\"8\" fill=\"#1E293B\"/><ellipse cx=\"119\" cy=\"112\" rx=\"4\" ry=\"3\" fill=\"#FB7185\"/></g><g class=\"moni-fx\"><circle cx=\"198\" cy=\"44\" r=\"16\" fill=\"#FEF9C3\" stroke=\"#F59E0B\" stroke-width=\"2.8\"/><path d=\"M198 35 V47\" stroke=\"#D97706\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><circle cx=\"198\" cy=\"53\" r=\"2.2\" fill=\"#D97706\"/><path d=\"M36 42 L48 50\" stroke=\"#FACC15\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M28 58 L42 60\" stroke=\"#38BDF8\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M44 28 L52 38\" stroke=\"#FB7185\" stroke-width=\"3.5\" stroke-linecap=\"round\"/></g></svg>",
  "moni_13_confused": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse class=\"moni-shadow\" cx=\"119\" cy=\"226\" rx=\"54\" ry=\"9\" fill=\"#E2E8F0\"/><g class=\"moni-tail\"><path d=\"M150 190 C184 194 208 176 204 152 C202 138 190 134 180 142 C170 150 164 166 150 174 Z\" fill=\"#F59E0B\"/><path d=\"M180 142 C190 134 202 138 204 152 C204 161 198 168 191 173 C186 164 189 156 180 154 C178 148 178 144 180 142 Z\" fill=\"#FFFBF2\"/></g><g class=\"moni-body\"><rect x=\"88\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"128\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 140 C78 124 94 118 119 118 C144 118 160 124 160 140 L166 196 C166 208 152 214 119 214 C86 214 72 208 72 196 Z\" fill=\"#F59E0B\"/><path d=\"M94 144 C94 134 105 130 119 130 C133 130 144 134 144 144 L146 198 C146 205 134 208 119 208 C104 208 92 205 92 198 Z\" fill=\"#FFFBF2\"/><g class=\"moni-arms\"><path d=\"M84 142 C60 144 48 134 52 122 C56 114 66 114 72 122 C76 128 84 132 94 136 Z\" fill=\"#F59E0B\"/><circle cx=\"58\" cy=\"122\" r=\"9.5\" fill=\"#1E293B\"/><path d=\"M154 146 C176 142 186 118 176 102 C170 94 160 98 162 108 C164 118 156 128 146 134 Z\" fill=\"#F59E0B\"/><circle cx=\"168\" cy=\"100\" r=\"9.5\" fill=\"#1E293B\"/></g><path d=\"M80 124 C92 134 146 134 158 124 C162 132 160 144 152 148 C136 154 102 154 86 148 C78 144 76 132 80 124 Z\" fill=\"#FB7185\"/><path d=\"M96 142 L84 172 C82 176 86 179 91 178 L108 172 L112 144 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/></g><g class=\"moni-head\" transform=\"rotate(7 119 110)\"><path d=\"M72 70 L56 32 C54 25 62 20 68 25 L106 48 Z\" fill=\"#F59E0B\"/><path d=\"M56 32 C54 25 62 20 68 25 L77 32 L62 44 Z\" fill=\"#1E293B\"/><path d=\"M76 64 L68 40 L94 54 Z\" fill=\"#FFFBF2\"/><path d=\"M166 68 L178 24 C179 17 171 13 165 18 L130 46 Z\" fill=\"#F59E0B\"/><path d=\"M178 24 C179 17 171 13 165 18 L156 26 L173 38 Z\" fill=\"#1E293B\"/><path d=\"M162 62 L168 34 L142 52 Z\" fill=\"#FFFBF2\"/><path d=\"M66 86 C66 56 90 42 119 42 C148 42 172 56 172 86 C172 108 154 128 119 128 C84 128 66 108 66 86 Z\" fill=\"#FBBF24\"/><path d=\"M68 92 L58 98 L72 106 Z\" fill=\"#FFFBF2\"/><path d=\"M170 92 L180 98 L166 106 Z\" fill=\"#FFFBF2\"/><path d=\"M68 92 C78 86 92 92 104 96 C112 92 126 92 134 96 C146 92 160 86 170 92 C166 114 148 128 119 128 C90 128 72 114 68 92 Z\" fill=\"#FFFBF2\"/><path d=\"M111 43 L119 32 L127 43 Z\" fill=\"#F59E0B\"/><path d=\"M84 64 Q94 58 104 59\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M134 57 Q144 59 154 65\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"95\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 82 Q119 78 125 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><g class=\"moni-eyes\"><circle cx=\"91\" cy=\"82\" r=\"5.8\" fill=\"#1E293B\"/><circle cx=\"93\" cy=\"80\" r=\"2\" fill=\"#FFFFFF\"/><circle cx=\"139\" cy=\"84\" r=\"5.8\" fill=\"#1E293B\"/><circle cx=\"141\" cy=\"82\" r=\"2\" fill=\"#FFFFFF\"/></g><ellipse cx=\"78\" cy=\"100\" rx=\"6\" ry=\"3.5\" fill=\"#FB7185\" opacity=\"0.4\"/><ellipse cx=\"160\" cy=\"100\" rx=\"6\" ry=\"3.5\" fill=\"#FB7185\" opacity=\"0.4\"/><path d=\"M112 96 C112 93 126 93 126 96 C126 100 122 104 119 104 C116 104 112 100 112 96 Z\" fill=\"#1E293B\"/><path d=\"M107 112 Q113 107 119 112 Q125 117 131 112\" stroke=\"#1E293B\" stroke-width=\"3.4\" stroke-linecap=\"round\"/></g><g class=\"moni-fx\"><rect x=\"20\" y=\"28\" width=\"42\" height=\"30\" rx=\"15\" fill=\"#FFF1F2\" stroke=\"#FB7185\" stroke-width=\"2.5\"/><path d=\"M31 39 C31 35.5 39 35.5 39 39 C39 41.5 35 42 35 44.5\" stroke=\"#E11D48\" stroke-width=\"2.8\" stroke-linecap=\"round\"/><circle cx=\"35\" cy=\"49\" r=\"1.6\" fill=\"#E11D48\"/><path d=\"M48 36 V44.5\" stroke=\"#2563EB\" stroke-width=\"2.8\" stroke-linecap=\"round\"/><circle cx=\"48\" cy=\"49\" r=\"1.6\" fill=\"#2563EB\"/></g></svg>",
  "moni_14_peek_password": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\" fill=\"none\"><ellipse class=\"moni-shadow\" cx=\"119\" cy=\"226\" rx=\"54\" ry=\"9\" fill=\"#E2E8F0\"/><g class=\"moni-tail\"><path d=\"M148 188 C184 192 212 172 210 144 C208 128 196 124 186 132 C174 140 168 156 150 168 Z\" fill=\"#F59E0B\"/><path d=\"M186 132 C196 124 208 128 210 144 C210 154 204 162 196 168 C190 158 194 150 184 148 C182 141 182 136 186 132 Z\" fill=\"#FFFBF2\"/></g><g class=\"moni-body\"><rect x=\"88\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><rect x=\"128\" y=\"198\" width=\"22\" height=\"26\" rx=\"11\" fill=\"#1E293B\"/><path d=\"M78 140 C78 124 94 118 119 118 C144 118 160 124 160 140 L166 196 C166 208 152 214 119 214 C86 214 72 208 72 196 Z\" fill=\"#F59E0B\"/><path d=\"M94 144 C94 134 105 130 119 130 C133 130 144 134 144 144 L146 198 C146 205 134 208 119 208 C104 208 92 205 92 198 Z\" fill=\"#FFFBF2\"/><path d=\"M80 124 C92 134 146 134 158 124 C162 132 160 144 152 148 C136 154 102 154 86 148 C78 144 76 132 80 124 Z\" fill=\"#FB7185\"/><path d=\"M96 142 L84 172 C82 176 86 179 91 178 L108 172 L112 144 Z\" fill=\"#F43F5E\"/><rect x=\"103\" y=\"135\" width=\"20\" height=\"14\" rx=\"7\" fill=\"#FB7185\"/></g><g class=\"moni-head\"><path d=\"M72 68 L62 24 C61 17 69 13 75 18 L108 46 Z\" fill=\"#F59E0B\"/><path d=\"M62 24 C61 17 69 13 75 18 L84 26 L67 38 Z\" fill=\"#1E293B\"/><path d=\"M76 62 L71 34 L96 52 Z\" fill=\"#FFFBF2\"/><path d=\"M166 68 L176 24 C177 17 169 13 163 18 L130 46 Z\" fill=\"#F59E0B\"/><path d=\"M176 24 C177 17 169 13 163 18 L154 26 L171 38 Z\" fill=\"#1E293B\"/><path d=\"M162 62 L167 34 L142 52 Z\" fill=\"#FFFBF2\"/><path d=\"M66 86 C66 56 90 42 119 42 C148 42 172 56 172 86 C172 108 154 128 119 128 C84 128 66 108 66 86 Z\" fill=\"#FBBF24\"/><path d=\"M68 92 L58 98 L72 106 Z\" fill=\"#FFFBF2\"/><path d=\"M170 92 L180 98 L166 106 Z\" fill=\"#FFFBF2\"/><path d=\"M68 92 C78 86 92 92 104 96 C112 92 126 92 134 96 C146 92 160 86 170 92 C166 114 148 128 119 128 C90 128 72 114 68 92 Z\" fill=\"#FFFBF2\"/><path d=\"M111 43 L119 32 L127 43 Z\" fill=\"#F59E0B\"/><circle cx=\"95\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><circle cx=\"143\" cy=\"82\" r=\"18\" fill=\"#E0F2FE\" fill-opacity=\"0.45\" stroke=\"#2563EB\" stroke-width=\"5.5\"/><path d=\"M113 82 Q119 78 125 82\" stroke=\"#2563EB\" stroke-width=\"5.5\" stroke-linecap=\"round\"/><g class=\"moni-eyes\"><circle cx=\"143\" cy=\"82\" r=\"5.5\" fill=\"#1E293B\"/><circle cx=\"145\" cy=\"80\" r=\"2\" fill=\"#FFFFFF\"/></g><ellipse cx=\"78\" cy=\"100\" rx=\"7\" ry=\"4\" fill=\"#FB7185\" opacity=\"0.55\"/><ellipse cx=\"160\" cy=\"100\" rx=\"7\" ry=\"4\" fill=\"#FB7185\" opacity=\"0.55\"/><path d=\"M112 96 C112 93 126 93 126 96 C126 100 122 104 119 104 C116 104 112 100 112 96 Z\" fill=\"#1E293B\"/><path d=\"M110 109 Q119 116 128 109\" stroke=\"#1E293B\" stroke-width=\"3.5\" stroke-linecap=\"round\"/></g><g class=\"moni-arms\"><path d=\"M84 142 C60 132 54 102 74 86 L94 82 C98 94 94 108 82 116 L94 134 Z\" fill=\"#F59E0B\"/><ellipse cx=\"92\" cy=\"82\" rx=\"16\" ry=\"13\" fill=\"#1E293B\"/><path d=\"M154 142 C178 134 184 112 168 96 L152 94 C148 104 150 116 160 122 L146 134 Z\" fill=\"#F59E0B\"/><ellipse cx=\"150\" cy=\"96\" rx=\"14\" ry=\"10.5\" fill=\"#1E293B\"/></g><g class=\"moni-fx\"><rect x=\"184\" y=\"42\" width=\"28\" height=\"22\" rx=\"7\" fill=\"#EFF6FF\" stroke=\"#2563EB\" stroke-width=\"2.5\"/><path d=\"M192 42 V36 C192 31.5 204 31.5 204 36 V42\" stroke=\"#2563EB\" stroke-width=\"2.5\" stroke-linecap=\"round\"/><circle cx=\"198\" cy=\"53\" r=\"2.6\" fill=\"#2563EB\"/></g></svg>",
  "scene_level_1": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 220 144\" width=\"220\" height=\"144\" fill=\"none\"><rect x=\"18\" y=\"20\" width=\"54\" height=\"16\" rx=\"8\" fill=\"#FFFFFF\" opacity=\"0.28\"/><circle cx=\"38\" cy=\"20\" r=\"11\" fill=\"#FFFFFF\" opacity=\"0.28\"/><rect x=\"140\" y=\"14\" width=\"44\" height=\"14\" rx=\"7\" fill=\"#FFFFFF\" opacity=\"0.25\"/><circle cx=\"176\" cy=\"40\" r=\"18\" fill=\"#FACC15\"/><path d=\"M0 112 Q52 62 118 96 Q172 64 220 90 L220 144 L0 144 Z\" fill=\"#FFE4E6\" opacity=\"0.35\"/><path d=\"M12 144 Q74 84 156 106 Q192 92 220 108 L220 144 Z\" fill=\"#10B981\"/><path d=\"M112 144 Q118 118 148 110 Q176 104 188 118 L156 144 Z\" fill=\"#FDE68A\"/><rect x=\"56\" y=\"86\" width=\"8\" height=\"24\" rx=\"4\" fill=\"#92400E\"/><circle cx=\"60\" cy=\"76\" r=\"18\" fill=\"#34D399\"/><rect x=\"176\" y=\"74\" width=\"7\" height=\"22\" rx=\"3.5\" fill=\"#92400E\"/><circle cx=\"179\" cy=\"64\" r=\"15\" fill=\"#FACC15\"/><g transform=\"rotate(-10 104 64)\"><rect x=\"86\" y=\"46\" width=\"36\" height=\"36\" rx=\"10\" fill=\"#FFFFFF\"/><path d=\"M104 55 V73 M95 64 H113\" stroke=\"#F43F5E\" stroke-width=\"5\" stroke-linecap=\"round\"/></g><g transform=\"rotate(8 146 78)\"><rect x=\"130\" y=\"62\" width=\"32\" height=\"32\" rx=\"9\" fill=\"#FACC15\"/><path d=\"M146 70 V86 M138 78 H154\" stroke=\"#1E293B\" stroke-width=\"5\" stroke-linecap=\"round\"/></g></svg>",
  "scene_level_2": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 220 144\" width=\"220\" height=\"144\" fill=\"none\"><rect x=\"16\" y=\"24\" width=\"52\" height=\"14\" rx=\"7\" fill=\"#FFFFFF\" opacity=\"0.25\"/><rect x=\"148\" y=\"32\" width=\"50\" height=\"14\" rx=\"7\" fill=\"#FFFFFF\" opacity=\"0.25\"/><path d=\"M8 144 L66 72 L124 144 Z\" fill=\"#A78BFA\"/><path d=\"M54 87 L66 72 L78 87 L71 83 L66 89 L61 83 Z\" fill=\"#FFFFFF\" opacity=\"0.85\"/><path d=\"M90 144 L154 62 L218 144 Z\" fill=\"#6D28D9\" opacity=\"0.65\"/><path d=\"M140 80 L154 62 L168 80 L160 76 L154 83 L148 76 Z\" fill=\"#FFFFFF\" opacity=\"0.85\"/><path d=\"M0 124 Q88 102 220 122 L220 144 L0 144 Z\" fill=\"#34D399\"/><g transform=\"translate(86, 12)\"><circle cx=\"28\" cy=\"28\" r=\"24\" fill=\"#FACC15\"/><path d=\"M28 4 C38 4 42 52 28 52 C14 52 18 4 28 4 Z\" fill=\"#FB7185\"/><line x1=\"20\" y1=\"50\" x2=\"22\" y2=\"62\" stroke=\"#FFFBF2\" stroke-width=\"2.5\"/><line x1=\"36\" y1=\"50\" x2=\"34\" y2=\"62\" stroke=\"#FFFBF2\" stroke-width=\"2.5\"/><rect x=\"19\" y=\"61\" width=\"18\" height=\"12\" rx=\"4\" fill=\"#FFFBF2\"/><path d=\"M20 28 H36\" stroke=\"#FFFBF2\" stroke-width=\"5\" stroke-linecap=\"round\"/></g></svg>",
  "scene_level_3": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 220 144\" width=\"220\" height=\"144\" fill=\"none\"><rect x=\"20\" y=\"20\" width=\"48\" height=\"14\" rx=\"7\" fill=\"#FFFFFF\" opacity=\"0.3\"/><circle cx=\"170\" cy=\"34\" r=\"15\" fill=\"#FACC15\"/><path d=\"M108 118 Q154 78 214 114 L214 134 L108 134 Z\" fill=\"#10B981\"/><path d=\"M150 96 L156 46 H172 L178 96 Z\" fill=\"#FFFFFF\"/><path d=\"M153 72 H175 L176 84 H152 Z\" fill=\"#FB7185\"/><rect x=\"155\" y=\"38\" width=\"18\" height=\"10\" rx=\"3\" fill=\"#FACC15\"/><path d=\"M153 38 L164 26 L175 38 Z\" fill=\"#FB7185\"/><path d=\"M34 106 H96 L88 120 H42 Z\" fill=\"#FACC15\"/><path d=\"M64 104 V56 L92 98 Z\" fill=\"#FFFFFF\"/><path d=\"M60 104 V66 L38 98 Z\" fill=\"#E0F2FE\"/><g transform=\"translate(96, 36)\"><rect x=\"0\" y=\"0\" width=\"34\" height=\"34\" rx=\"10\" fill=\"#FFFFFF\"/><path d=\"M10.5 10.5 L23.5 23.5 M23.5 10.5 L10.5 23.5\" stroke=\"#2563EB\" stroke-width=\"4.5\" stroke-linecap=\"round\"/></g><path d=\"M0 118 Q36 108 72 118 Q108 128 144 118 Q180 108 220 118 L220 144 L0 144 Z\" fill=\"#0EA5E9\"/><path d=\"M0 128 Q44 120 88 128 Q132 136 176 128 Q202 124 220 128 L220 144 L0 144 Z\" fill=\"#38BDF8\" opacity=\"0.6\"/></svg>",
  "scene_level_4": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 220 144\" width=\"220\" height=\"144\" fill=\"none\"><rect x=\"22\" y=\"22\" width=\"50\" height=\"14\" rx=\"7\" fill=\"#FFFFFF\" opacity=\"0.28\"/><circle cx=\"42\" cy=\"22\" r=\"10\" fill=\"#FFFFFF\" opacity=\"0.28\"/><rect x=\"144\" y=\"18\" width=\"46\" height=\"14\" rx=\"7\" fill=\"#FFFFFF\" opacity=\"0.25\"/><circle cx=\"176\" cy=\"36\" r=\"16\" fill=\"#FACC15\"/><path d=\"M0 118 Q58 76 124 106 Q178 78 220 102 L220 144 L0 144 Z\" fill=\"#34D399\"/><path d=\"M16 144 Q82 94 162 114 Q194 102 220 116 L220 144 Z\" fill=\"#059669\"/><rect x=\"58\" y=\"92\" width=\"8\" height=\"24\" rx=\"4\" fill=\"#92400E\"/><circle cx=\"62\" cy=\"82\" r=\"17\" fill=\"#A7F3D0\"/><rect x=\"176\" y=\"84\" width=\"7\" height=\"22\" rx=\"3.5\" fill=\"#92400E\"/><circle cx=\"179\" cy=\"74\" r=\"14\" fill=\"#FACC15\"/><g transform=\"translate(96, 38)\"><rect x=\"0\" y=\"0\" width=\"34\" height=\"34\" rx=\"10\" fill=\"#FFFFFF\"/><path d=\"M9 17 H25\" stroke=\"#059669\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><circle cx=\"17\" cy=\"10\" r=\"2.8\" fill=\"#059669\"/><circle cx=\"17\" cy=\"24\" r=\"2.8\" fill=\"#059669\"/></g></svg>",
  "scene_login_bg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 680 900\" width=\"680\" height=\"900\" fill=\"none\"><rect width=\"680\" height=\"900\" fill=\"#FACC15\"/><rect x=\"52\" y=\"138\" width=\"96\" height=\"24\" rx=\"12\" fill=\"#FEF08A\"/><circle cx=\"88\" cy=\"138\" r=\"18\" fill=\"#FEF08A\"/><rect x=\"510\" y=\"182\" width=\"110\" height=\"26\" rx=\"13\" fill=\"#FEF08A\"/><circle cx=\"556\" cy=\"182\" r=\"20\" fill=\"#FEF08A\"/><g transform=\"rotate(-12 120 320)\"><rect x=\"88\" y=\"288\" width=\"64\" height=\"64\" rx=\"18\" fill=\"#2563EB\"/><path d=\"M120 306 V334 M106 320 H134\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/></g><g transform=\"rotate(11 560 330)\"><rect x=\"528\" y=\"298\" width=\"64\" height=\"64\" rx=\"18\" fill=\"#FB7185\"/><path d=\"M548 318 L572 342 M572 318 L548 342\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/></g><g transform=\"rotate(8 130 560)\"><rect x=\"102\" y=\"532\" width=\"56\" height=\"56\" rx=\"16\" fill=\"#10B981\"/><path d=\"M118 560 H142\" stroke=\"#FFFFFF\" stroke-width=\"6.5\" stroke-linecap=\"round\"/></g><g transform=\"rotate(-9 552 550)\"><rect x=\"524\" y=\"522\" width=\"56\" height=\"56\" rx=\"16\" fill=\"#8B5CF6\"/><path d=\"M538 550 H566\" stroke=\"#FFFFFF\" stroke-width=\"6\" stroke-linecap=\"round\"/><circle cx=\"552\" cy=\"539\" r=\"4\" fill=\"#FFFFFF\"/><circle cx=\"552\" cy=\"561\" r=\"4\" fill=\"#FFFFFF\"/></g><path d=\"M210 210 L215 223 L228 228 L215 233 L210 246 L205 233 L192 228 L205 223 Z\" fill=\"#FFFBF2\"/><path d=\"M478 242 L482 252 L492 256 L482 260 L478 270 L474 260 L464 256 L474 252 Z\" fill=\"#FFFFFF\"/><path d=\"M0 742 Q170 662 356 728 Q520 676 680 734 L680 900 L0 900 Z\" fill=\"#34D399\"/><path d=\"M0 796 Q220 734 456 802 Q580 774 680 798 L680 900 L0 900 Z\" fill=\"#10B981\"/><rect x=\"78\" y=\"694\" width=\"12\" height=\"44\" rx=\"6\" fill=\"#92400E\"/><circle cx=\"84\" cy=\"676\" r=\"28\" fill=\"#059669\"/><rect x=\"582\" y=\"696\" width=\"12\" height=\"44\" rx=\"6\" fill=\"#92400E\"/><circle cx=\"588\" cy=\"680\" r=\"26\" fill=\"#059669\"/><circle cx=\"340\" cy=\"430\" r=\"168\" fill=\"#FFFBF2\" opacity=\"0.55\"/></svg>"
};

// Render SVG dari RAW_SVGS agar tajam di semua ukuran dan tersembunyi dari screen reader
export function SvgArt({ name, className = '', style }) {
  const html = RAW_SVGS[name] || '';
  return (
    <span
      className={`svg-fit ${className}`.trim()}
      style={style}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

// Pemetaan nama file pose maskot ke kelas animasi mood di App.css
const MONI_MOOD_MAP = {
  moni_01_welcome: 'welcome',
  moni_02_guiding: 'guiding',
  moni_03_thinking: 'thinking',
  moni_04_encouraging: 'encouraging',
  moni_05_happy: 'happy',
  moni_06_champion: 'champion',
  moni_07_cheerful: 'cheerful',
  moni_08_overjoyed: 'overjoyed',
  moni_09_proud: 'proud',
  moni_10_curious: 'curious',
  moni_11_chin_think: 'chin_think',
  moni_12_surprised: 'surprised',
  moni_13_confused: 'confused',
  moni_14_peek_password: 'peek_password',
};

// Komponen maskot MONI; key={name} memicu ulang animasi transisi tiap pergantian ekspresi
export function MoniMascot({ name = 'moni_07_cheerful', className = '', style, animated = true }) {
  const mood = MONI_MOOD_MAP[name] || 'cheerful';
  const animClasses = animated ? `moni-anim moni-switch mood-${mood}` : '';
  return (
    <SvgArt
      key={name}
      name={name}
      className={`${animClasses} ${className}`.trim()}
      style={style}
    />
  );
}

// Logo utama MONSAKUN untuk header login, sidebar siswa, dan sidebar panel staff
export function MonsakunLogo({
  variant = 'horizontal',
  size = 'md',
  subtitle = '',
  className = '',
  style,
}) {
  const isInverse = variant === 'inverse';
  const isStacked = variant === 'stacked';
  const isMarkOnly = variant === 'mark';
  const markName = isInverse ? 'logo_moni_mark_inverse' : 'logo_moni_mark';
  const iconPx = size === 'sm' ? 36 : size === 'lg' ? 56 : 44;

  if (isMarkOnly) {
    return (
      <SvgArt
        name={markName}
        className={`mk-logo-badge ${className}`.trim()}
        style={{ width: iconPx, height: iconPx, ...style }}
      />
    );
  }

  return (
    <div
      className={[
        'mk-brand-mark',
        isInverse ? 'is-inverse' : '',
        isStacked ? 'is-stacked' : '',
        `size-${size}`,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      <SvgArt
        name={markName}
        className="mk-logo-badge"
        style={{ width: iconPx, height: iconPx }}
      />
      <div className="mk-brand-text">
        <span className="mk-brand-title">MONIMATH</span>
        {subtitle && <div className="mk-brand-sub">{subtitle}</div>}
      </div>
    </div>
  );
}

// Kumpulan ikon vektor ringan untuk navigasi, tombol aksi, dan kartu
export const UIIcons = {
  foxMark: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 4.5L9.2 8.2H14.8L19 4.5L20 12.5C20 16.9 16.4 20 12 20C7.6 20 4 16.9 4 12.5L5 4.5Z" fill="#FACC15" />
      <path d="M7.5 13.2C7.5 11.3 9.5 10 12 10C14.5 10 16.5 11.3 16.5 13.2C16.5 15.8 14.5 18 12 18C9.5 18 7.5 15.8 7.5 13.2Z" fill="#FFFBF2" />
      <circle cx="9.6" cy="12.6" r="1.25" fill="#1E293B" />
      <circle cx="14.4" cy="12.6" r="1.25" fill="#1E293B" />
      <path d="M10.9 15.1H13.1L12 16.4L10.9 15.1Z" fill="#1E293B" />
    </svg>
  ),
  home: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /><path d="M9.5 20v-6h5v6" />
    </svg>
  ),
  trophy: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4h12v5a6 6 0 0 1-12 0V4Z" /><path d="M6 6H3v2a3 3 0 0 0 3 3" /><path d="M18 6h3v2a3 3 0 0 1-3 3" /><path d="M12 15v5" /><path d="M8 20h8" />
    </svg>
  ),
  help: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M9.5 9.2a2.5 2.5 0 1 1 3.8 2.1c-.9.5-1.3 1-1.3 2" /><circle cx="12" cy="17" r="0.8" fill="currentColor" />
    </svg>
  ),
  monitor: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8" /><path d="M12 16v4" />
    </svg>
  ),
  logout: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  eye: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
    </svg>
  ),
  eyeOff: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.9 17.9A10.1 10.1 0 0 1 12 19.5C5.6 19.5 2 12 2 12a18 18 0 0 1 5.1-5.9" />
      <path d="M9.9 5.7A9.7 9.7 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a18.4 18.4 0 0 1-2.4 3.4" />
      <line x1="3" y1="3" x2="21" y2="21" />
    </svg>
  ),
  check: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  back: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
    </svg>
  ),
  bulb: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18h6" /><path d="M10 22h4" /><path d="M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2Z" />
    </svg>
  ),
  reset: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><polyline points="3 3 3 8 8 8" />
    </svg>
  ),
  grid: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  book: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </svg>
  ),
  bolt: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  ),
  download: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  copy: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  plus: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  close: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  trash: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" />
    </svg>
  ),
  refresh: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" /><polyline points="21 3 21 8 16 8" />
    </svg>
  ),
  grip: (
    <svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true">
      <circle cx="4" cy="4" r="1.5" /><circle cx="10" cy="4" r="1.5" />
      <circle cx="4" cy="9" r="1.5" /><circle cx="10" cy="9" r="1.5" />
      <circle cx="4" cy="14" r="1.5" /><circle cx="10" cy="14" r="1.5" />
    </svg>
  ),
  warning: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  lock: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2.5" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  ),
  volumeOn: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    </svg>
  ),
  volumeOff: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  )
};

// Medali lencana di beranda siswa (berwarna bila terbuka, abu-abu bila terkunci)
export function BadgeMedal({ type, unlocked }) {
  const bgMap = {
    star: ['#FB7185', '#FFE4E6', '#FACC15'],
    plusminus: ['#2563EB', '#DBEAFE', '#FACC15'],
    crown: ['#10B981', '#D1FAE5', '#FACC15'],
    mul: ['#8B5CF6', '#EDE9FE', '#FFFFFF'],
    div: ['#0284C7', '#E0F2FE', '#FFFFFF'],
    cup: ['#F59E0B', '#FEF3C7', '#FFFFFF'],
  };
  const [fill, ring, fg] = unlocked ? (bgMap[type] || bgMap.star) : ['#CBD5E1', '#E2E8F0', '#94A3B8'];
  return (
    <svg width="68" height="68" viewBox="0 0 68 68" fill="none" aria-hidden="true">
      <circle cx="34" cy="34" r="32" fill={ring} />
      <circle cx="34" cy="34" r="25" fill={fill} />
      {type === 'star' && <path d="M34 19l4.2 8.5 9.3 1.4-6.7 6.5 1.6 9.3L34 40.3l-8.4 4.4 1.6-9.3-6.7-6.5 9.3-1.4L34 19Z" fill={fg} />}
      {type === 'plusminus' && (
        <>
          <path d="M28 24v10M23 29h10" stroke={fg} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M36 41h9" stroke="#FFFBF2" strokeWidth="3.6" strokeLinecap="round" />
        </>
      )}
      {type === 'crown' && <path d="M21 41l2.5-14 7.5 6.5L34 23l3 10.5 7.5-6.5L47 41H21Z" fill={fg} />}
      {type === 'mul' && <path d="M26 26l16 16M42 26L26 42" stroke={fg} strokeWidth="4" strokeLinecap="round" />}
      {type === 'div' && (
        <>
          <line x1="24" y1="34" x2="44" y2="34" stroke={fg} strokeWidth="4" strokeLinecap="round" />
          <circle cx="34" cy="25.5" r="2.8" fill={fg} />
          <circle cx="34" cy="42.5" r="2.8" fill={fg} />
        </>
      )}
      {type === 'cup' && (
        <>
          <path d="M25 23h18l-2 13a7 7 0 0 1-14 0l-2-13Z" fill={fg} />
          <rect x="29" y="42" width="10" height="3.5" rx="1.7" fill={fg} />
        </>
      )}
    </svg>
  );
}

// Modal panduan 3 langkah bermain MONSAKUN (dipanggil dari Beranda Siswa dan GameWorkspace)
export function TutorialModal({ open, onClose, onStartTour = null }) {
  if (!open) return null;
  return (
    <div className="mk-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mk-modal-card" role="dialog" aria-modal="true" aria-labelledby="mk-tut-title">
        <div className="mk-tut-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <MoniMascot name="moni_02_guiding" style={{ width: 92, height: 92 }} />
            <div>
              <h2 id="mk-tut-title" className="mk-tut-title">Cara Bermain MONIMATH</h2>
              <p className="mk-tut-sub">Susun cerita matematika dalam 3 langkah mudah!</p>
            </div>
          </div>
          <button type="button" className="mk-icon-close" onClick={onClose} aria-label="Tutup">
            {UIIcons.close}
          </button>
        </div>
        <div className="mk-tut-body">
          <div className="mk-tut-steps">
            <div className="mk-tut-step">
              <span className="mk-step-num" style={{ background: '#0284C7' }}>1</span>
              <div>
                <strong>Lihat Papan Hitungan Target</strong>
                <p>Perhatikan angka pertama, tanda operasi (+, −, ×, atau ÷), dan angka kedua pada papan soal.</p>
              </div>
            </div>
            <div className="mk-tut-step">
              <span className="mk-step-num" style={{ background: '#D97706' }}>2</span>
              <div>
                <strong>Geser Bebas atau Pasang ke 3 Slot</strong>
                <p>Kartu kalimat bisa digeser bebas ke mana saja di layar untuk berpikir, atau langsung dipasang ke <strong>1. Keadaan Awal</strong>, <strong>2. Kejadian</strong>, dan <strong>3. Pertanyaan</strong>.</p>
              </div>
            </div>
            <div className="mk-tut-step">
              <span className="mk-step-num" style={{ background: '#059669' }}>3</span>
              <div>
                <strong>Periksa Susunan &amp; Baca Petunjuk MONI</strong>
                <p>Satu soal bisa punya lebih dari 1 susunan cerita yang benar! Jika belum tepat, MONI akan memberi petunjuk bagian yang perlu dicek.</p>
              </div>
            </div>
          </div>
          {onStartTour ? (
            <div className="mk-tut-actions">
              <button
                type="button"
                className="btn-soft"
                onClick={() => {
                  onClose();
                  onStartTour();
                }}
              >
                Ulangi Tur Interaktif
              </button>
              <button type="button" className="btn-gold-3d" onClick={onClose}>
                Mengerti, Ayo Main!
              </button>
            </div>
          ) : (
            <button type="button" className="btn-gold-3d" style={{ width: '100%' }} onClick={onClose}>
              Mengerti, Ayo Main!
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Modal konfirmasi pengganti window.confirm untuk aksi hapus atau reset progres di StaffDashboard
export function ConfirmDialog({ dialog, onClose }) {
  if (!dialog) return null;
  const isPrimary = dialog.tone === 'primary';
  return (
    <div className="mk-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mk-modal-card compact" role="dialog" aria-modal="true">
        <div className={`mk-dialog-icon ${isPrimary ? 'primary' : 'danger'}`}>
          {isPrimary ? UIIcons.reset : UIIcons.warning}
        </div>
        <h3 className="mk-dialog-title">{dialog.title}</h3>
        <p className="mk-dialog-msg">{dialog.message}</p>
        <div className="mk-dialog-actions">
          <button type="button" className="btn-soft" onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className={isPrimary ? 'btn-primary-mk' : 'btn-danger-solid'}
            onClick={async () => {
              const fn = dialog.onConfirm;
              onClose();
              if (fn) await fn();
            }}
          >
            {dialog.confirmLabel || 'Ya, Lanjutkan'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Modal ubah judul level pengganti window.prompt di tab Kelola Soal
export function RenameLevelDialog({ level, onClose, onSubmit }) {
  const [title, setTitle] = useState(level?.title || '');
  if (!level) return null;
  return (
    <div className="mk-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mk-modal-card compact" role="dialog" aria-modal="true">
        <h3 className="mk-dialog-title">Ubah Judul Level {level.level_number}</h3>
        <p className="mk-dialog-msg">Perbarui nama tampilan level agar mudah dikenali siswa.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            await onSubmit(level, title.trim());
            onClose();
          }}
        >
          <input
            className="mk-text-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />
          <div className="mk-dialog-actions" style={{ marginTop: 20 }}>
            <button type="button" className="btn-soft" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn-primary-mk">
              Simpan Nama
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Hook notifikasi toast singkat yang hilang otomatis setelah 3 detik
export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const pushToast = useCallback((text, tone = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);
  return { toasts, pushToast };
}

// Dropdown pemilih kelas kustom dengan badge kode kelas di panel peringkat dan staff
export function ClassSelect({ value, options, onChange, ariaLabel = 'Pilih kelas' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  // Tutup dropdown saat klik di luar area atau menekan tombol Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const selected = options.find((o) => String(o.value) === String(value)) || options[0] || null;

  return (
    <div className={`mk-select ${open ? 'is-open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="mk-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="mk-select-label">
          {selected ? selected.label : 'Pilih kelas'}
          {selected?.meta && <span className="mk-select-meta num">{selected.meta}</span>}
        </span>
        <svg
          className="mk-select-chevron"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <ul className="mk-select-menu" role="listbox" aria-label={ariaLabel}>
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <li key={String(opt.value)} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`mk-select-option ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    onChange(String(opt.value));
                    setOpen(false);
                  }}
                >
                  <span className="mk-select-option-main">
                    <span>{opt.label}</span>
                    {opt.meta && <span className="mk-select-code num">{opt.meta}</span>}
                  </span>
                  {isSelected && <span className="mk-select-check">{UIIcons.check}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Tombol pengatur efek suara (variant sidebar di beranda, topbar di layar permainan)
export function AudioControls({ variant = 'sidebar' }) {
  const { sfxEnabled, toggleSfx } = useAudioPrefs();
  const isTopbar = variant === 'topbar';
  return (
    <div className={`audio-controls ${isTopbar ? 'is-topbar' : ''}`}>
      <button
        type="button"
        className={`audio-toggle-btn ${sfxEnabled ? 'is-on' : 'is-off'}`}
        onClick={toggleSfx}
        aria-pressed={sfxEnabled}
        title={sfxEnabled ? 'Matikan Efek Suara (SFX)' : 'Nyalakan Efek Suara (SFX)'}
      >
        {sfxEnabled ? UIIcons.volumeOn : UIIcons.volumeOff}
        <span>Suara {sfxEnabled ? 'On' : 'Off'}</span>
      </button>
    </div>
  );
}

// Wadah daftar notifikasi toast yang melayang di sudut layar
export function ToastRegion({ toasts }) {
  if (!toasts || toasts.length === 0) return null;
  return (
    <div className="mk-toast-region" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`mk-toast ${t.tone === 'coral' || t.tone === 'wrong' ? 'coral' : 'success'}`}>
          <span className="mk-toast-dot">
            {t.tone === 'coral' || t.tone === 'wrong' ? UIIcons.bulb : UIIcons.check}
          </span>
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}
