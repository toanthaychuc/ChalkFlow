// Auto-imported 3D geometry catalog from AppQuanlyHS (Quan hệ song song & Quan hệ vuông góc)
export interface SpaceModelItem {
  id: string;
  name: string;
  items?: SpaceModelItem[];
}

export interface SpaceModelSubgroup {
  id: string;
  name: string;
  items: SpaceModelItem[];
}

export interface SpaceModelCategory {
  id: string;
  name: string;
  icon: string;
  subgroups?: SpaceModelSubgroup[];
  items?: SpaceModelItem[];
}

export interface SpaceModelDef {
  id: string;
  topic: 'parallel' | 'perpendicular';
  categoryName: string;
  subName: string;
  name: string;
  vertices: Record<string, [number, number, number]>;
  faces: string[][];
  edges: [string, string][];
  rightAngles?: [string, string, string][];
  labels: string[];
}

export const SPACE_PARALLEL_CATEGORIES: SpaceModelCategory[] = [
  {
    "id": "quad",
    "name": "Chóp tứ giác S.ABCD",
    "icon": "🔷",
    "items": [
      {
        "id": "quad_parallelogram",
        "name": "Đáy là hình bình hành"
      },
      {
        "id": "quad_rectangle",
        "name": "Đáy là hình chữ nhật"
      },
      {
        "id": "quad_square",
        "name": "Đáy là hình vuông"
      },
      {
        "id": "quad_rhombus",
        "name": "Đáy là hình thoi"
      },
      {
        "id": "quad_arbitrary",
        "name": "Đáy là tứ giác bất kì"
      },
      {
        "id": "quad_trapezoid",
        "name": "Đáy là hình thang thường"
      },
      {
        "id": "quad_trapezoid_ab_2cd",
        "name": "Đáy là hình thang có AB=2CD"
      }
    ]
  },
  {
    "id": "tri",
    "name": "Chóp tam giác S.ABC",
    "icon": "🔺",
    "items": [
      {
        "id": "tri_general",
        "name": "Đáy là tam giác thường"
      },
      {
        "id": "tri_right",
        "name": "Đáy là tam giác vuông",
        "items": [
          {
            "id": "tri_right_a",
            "name": "Vuông tại A"
          },
          {
            "id": "tri_right_b",
            "name": "Vuông tại B"
          },
          {
            "id": "tri_right_c",
            "name": "Vuông tại C"
          }
        ]
      },
      {
        "id": "tri_right_isos",
        "name": "Đáy là tam giác vuông cân",
        "items": [
          {
            "id": "tri_right_isos_a",
            "name": "Vuông cân tại A"
          },
          {
            "id": "tri_right_isos_b",
            "name": "Vuông cân tại B"
          },
          {
            "id": "tri_right_isos_c",
            "name": "Vuông cân tại C"
          }
        ]
      },
      {
        "id": "tri_equilateral",
        "name": "Đáy là tam giác đều"
      },
      {
        "id": "tri_isosceles",
        "name": "Đáy là tam giác cân",
        "items": [
          {
            "id": "tri_isosceles_a",
            "name": "Cân tại A"
          },
          {
            "id": "tri_isosceles_b",
            "name": "Cân tại B"
          },
          {
            "id": "tri_isosceles_c",
            "name": "Cân tại C"
          }
        ]
      }
    ]
  },
  {
    "id": "tetra",
    "name": "Tứ diện ABCD",
    "icon": "🔶",
    "items": [
      {
        "id": "tetra_general",
        "name": "Đáy BCD là tam giác thường"
      },
      {
        "id": "tetra_right",
        "name": "Đáy BCD là tam giác vuông",
        "items": [
          {
            "id": "tetra_right_b",
            "name": "Vuông tại B"
          },
          {
            "id": "tetra_right_c",
            "name": "Vuông tại C"
          },
          {
            "id": "tetra_right_d",
            "name": "Vuông tại D"
          }
        ]
      },
      {
        "id": "tetra_right_isos",
        "name": "Đáy BCD là tam giác vuông cân",
        "items": [
          {
            "id": "tetra_right_isos_b",
            "name": "Vuông cân tại B"
          },
          {
            "id": "tetra_right_isos_c",
            "name": "Vuông cân tại C"
          },
          {
            "id": "tetra_right_isos_d",
            "name": "Vuông cân tại D"
          }
        ]
      },
      {
        "id": "tetra_equilateral",
        "name": "Đáy BCD là tam giác đều"
      },
      {
        "id": "tetra_isosceles",
        "name": "Đáy BCD là tam giác cân",
        "items": [
          {
            "id": "tetra_isosceles_b",
            "name": "Cân tại B"
          },
          {
            "id": "tetra_isosceles_c",
            "name": "Cân tại C"
          },
          {
            "id": "tetra_isosceles_d",
            "name": "Cân tại D"
          }
        ]
      }
    ]
  },
  {
    "id": "prism_right",
    "name": "Lăng trụ đứng",
    "icon": "🏛️",
    "items": [
      {
        "id": "prism_right_square",
        "name": "Đáy là hình vuông"
      },
      {
        "id": "prism_right_rectangle",
        "name": "Đáy là hình chữ nhật"
      },
      {
        "id": "prism_right_parallelogram",
        "name": "Đáy là hình bình hành"
      },
      {
        "id": "prism_right_rhombus",
        "name": "Đáy là hình thoi"
      },
      {
        "id": "prism_right_trapezoid",
        "name": "Đáy là hình thang"
      },
      {
        "id": "prism_right_tri_right",
        "name": "Đáy là tam giác vuông",
        "items": [
          {
            "id": "prism_right_tri_right_a",
            "name": "Vuông tại A"
          },
          {
            "id": "prism_right_tri_right_b",
            "name": "Vuông tại B"
          },
          {
            "id": "prism_right_tri_right_c",
            "name": "Vuông tại C"
          }
        ]
      },
      {
        "id": "prism_right_tri_right_isos",
        "name": "Đáy là tam giác vuông cân",
        "items": [
          {
            "id": "prism_right_tri_right_isos_a",
            "name": "Vuông cân tại A"
          },
          {
            "id": "prism_right_tri_right_isos_b",
            "name": "Vuông cân tại B"
          },
          {
            "id": "prism_right_tri_right_isos_c",
            "name": "Vuông cân tại C"
          }
        ]
      },
      {
        "id": "prism_right_tri_isosceles",
        "name": "Đáy là tam giác cân",
        "items": [
          {
            "id": "prism_right_tri_isosceles_a",
            "name": "Cân tại A"
          },
          {
            "id": "prism_right_tri_isosceles_b",
            "name": "Cân tại B"
          },
          {
            "id": "prism_right_tri_isosceles_c",
            "name": "Cân tại C"
          }
        ]
      }
    ]
  },
  {
    "id": "prism_oblique",
    "name": "Lăng trụ xiên",
    "icon": "📐",
    "items": [
      {
        "id": "prism_oblique_square",
        "name": "Đáy là hình vuông"
      },
      {
        "id": "prism_oblique_rectangle",
        "name": "Đáy là hình chữ nhật"
      },
      {
        "id": "prism_oblique_parallelogram",
        "name": "Đáy là hình bình hành"
      },
      {
        "id": "prism_oblique_rhombus",
        "name": "Đáy là hình thoi"
      },
      {
        "id": "prism_oblique_trapezoid",
        "name": "Đáy là hình thang"
      },
      {
        "id": "prism_oblique_tri_right",
        "name": "Đáy là tam giác vuông",
        "items": [
          {
            "id": "prism_oblique_tri_right_a",
            "name": "Vuông tại A"
          },
          {
            "id": "prism_oblique_tri_right_b",
            "name": "Vuông tại B"
          },
          {
            "id": "prism_oblique_tri_right_c",
            "name": "Vuông tại C"
          }
        ]
      },
      {
        "id": "prism_oblique_tri_right_isos",
        "name": "Đáy là tam giác vuông cân",
        "items": [
          {
            "id": "prism_oblique_tri_right_isos_a",
            "name": "Vuông cân tại A"
          },
          {
            "id": "prism_oblique_tri_right_isos_b",
            "name": "Vuông cân tại B"
          },
          {
            "id": "prism_oblique_tri_right_isos_c",
            "name": "Vuông cân tại C"
          }
        ]
      },
      {
        "id": "prism_oblique_tri_isosceles",
        "name": "Đáy là tam giác cân",
        "items": [
          {
            "id": "prism_oblique_tri_isosceles_a",
            "name": "Cân tại A"
          },
          {
            "id": "prism_oblique_tri_isosceles_b",
            "name": "Cân tại B"
          },
          {
            "id": "prism_oblique_tri_isosceles_c",
            "name": "Cân tại C"
          }
        ]
      }
    ]
  }
];

export const SPACE_PERPENDICULAR_CATEGORIES: SpaceModelCategory[] = [
  {
    "id": "quad",
    "name": "Khối chóp tứ giác S.ABCD",
    "icon": "🔷",
    "subgroups": [
      {
        "id": "quad_sa",
        "name": "Cạnh bên SA vuông góc với đáy",
        "items": [
          {
            "id": "quad_sa_parallelogram",
            "name": "Đáy là hình bình hành"
          },
          {
            "id": "quad_sa_square",
            "name": "Đáy là hình vuông"
          },
          {
            "id": "quad_sa_rectangle",
            "name": "Đáy là hình chữ nhật"
          },
          {
            "id": "quad_sa_rhombus",
            "name": "Đáy là hình thoi"
          },
          {
            "id": "quad_sa_arbitrary",
            "name": "Đáy là tứ giác bất kì"
          },
          {
            "id": "quad_sa_trapezoid_group",
            "name": "Đáy là hình thang",
            "items": [
              {
                "id": "quad_sa_trapezoid",
                "name": "Hình thang thường"
              },
              {
                "id": "quad_sa_trapezoid_2",
                "name": "Hình thang có AB = 2CD"
              }
            ]
          }
        ]
      },
      {
        "id": "quad_sab",
        "name": "Mặt bên (SAB) vuông góc với đáy",
        "items": [
          {
            "id": "quad_sab_parallelogram",
            "name": "Đáy là hình bình hành"
          },
          {
            "id": "quad_sab_square",
            "name": "Đáy là hình vuông"
          },
          {
            "id": "quad_sab_rectangle",
            "name": "Đáy là hình chữ nhật"
          },
          {
            "id": "quad_sab_rhombus",
            "name": "Đáy là hình thoi"
          },
          {
            "id": "quad_sab_arbitrary",
            "name": "Đáy là tứ giác bất kì"
          },
          {
            "id": "quad_sab_trapezoid_group",
            "name": "Đáy là hình thang",
            "items": [
              {
                "id": "quad_sab_trapezoid",
                "name": "Hình thang thường"
              },
              {
                "id": "quad_sab_trapezoid_2",
                "name": "Hình thang có AB = 2CD"
              }
            ]
          }
        ]
      }
    ],
    "items": [
      {
        "id": "quad_regular",
        "name": "Khối chóp tứ giác đều"
      }
    ]
  },
  {
    "id": "tri",
    "name": "Khối chóp tam giác S.ABC",
    "icon": "🔺",
    "subgroups": [
      {
        "id": "tri_sa",
        "name": "Cạnh bên SA vuông góc với đáy",
        "items": [
          {
            "id": "tri_sa_general",
            "name": "Đáy là tam giác thường"
          },
          {
            "id": "tri_sa_equilateral",
            "name": "Đáy là tam giác đều"
          },
          {
            "id": "tri_sa_right",
            "name": "Đáy là tam giác vuông",
            "items": [
              {
                "id": "tri_sa_right_a",
                "name": "Vuông tại A"
              },
              {
                "id": "tri_sa_right_b",
                "name": "Vuông tại B"
              },
              {
                "id": "tri_sa_right_c",
                "name": "Vuông tại C"
              }
            ]
          },
          {
            "id": "tri_sa_right_isos",
            "name": "Đáy là tam giác vuông cân",
            "items": [
              {
                "id": "tri_sa_right_isos_a",
                "name": "Vuông cân tại A"
              },
              {
                "id": "tri_sa_right_isos_b",
                "name": "Vuông cân tại B"
              },
              {
                "id": "tri_sa_right_isos_c",
                "name": "Vuông cân tại C"
              }
            ]
          },
          {
            "id": "tri_sa_isos",
            "name": "Đáy là tam giác cân",
            "items": [
              {
                "id": "tri_sa_isos_a",
                "name": "Cân tại A"
              },
              {
                "id": "tri_sa_isos_b",
                "name": "Cân tại B"
              },
              {
                "id": "tri_sa_isos_c",
                "name": "Cân tại C"
              }
            ]
          }
        ]
      },
      {
        "id": "tri_sab",
        "name": "Mặt bên (SAB) vuông góc với đáy",
        "items": [
          {
            "id": "tri_sab_general",
            "name": "Đáy là tam giác thường"
          },
          {
            "id": "tri_sab_equilateral",
            "name": "Đáy là tam giác đều"
          },
          {
            "id": "tri_sab_right",
            "name": "Đáy là tam giác vuông",
            "items": [
              {
                "id": "tri_sab_right_a",
                "name": "Vuông tại A"
              },
              {
                "id": "tri_sab_right_b",
                "name": "Vuông tại B"
              },
              {
                "id": "tri_sab_right_c",
                "name": "Vuông tại C"
              }
            ]
          },
          {
            "id": "tri_sab_right_isos",
            "name": "Đáy là tam giác vuông cân",
            "items": [
              {
                "id": "tri_sab_right_isos_a",
                "name": "Vuông cân tại A"
              },
              {
                "id": "tri_sab_right_isos_b",
                "name": "Vuông cân tại B"
              },
              {
                "id": "tri_sab_right_isos_c",
                "name": "Vuông cân tại C"
              }
            ]
          },
          {
            "id": "tri_sab_isos",
            "name": "Đáy là tam giác cân",
            "items": [
              {
                "id": "tri_sab_isos_a",
                "name": "Cân tại A"
              },
              {
                "id": "tri_sab_isos_b",
                "name": "Cân tại B"
              },
              {
                "id": "tri_sab_isos_c",
                "name": "Cân tại C"
              }
            ]
          }
        ]
      }
    ],
    "items": [
      {
        "id": "tri_regular",
        "name": "Khối chóp tam giác đều"
      }
    ]
  },
  {
    "id": "tetra",
    "name": "Khối tứ diện ABCD",
    "icon": "🔶",
    "subgroups": [
      {
        "id": "tetra_ab",
        "name": "Cạnh bên AB vuông góc với đáy",
        "items": [
          {
            "id": "tetra_ab_general",
            "name": "Đáy là tam giác thường"
          },
          {
            "id": "tetra_ab_equilateral",
            "name": "Đáy là tam giác đều"
          },
          {
            "id": "tetra_ab_right",
            "name": "Đáy là tam giác vuông",
            "items": [
              {
                "id": "tetra_ab_right_b",
                "name": "Vuông tại B"
              },
              {
                "id": "tetra_ab_right_c",
                "name": "Vuông tại C"
              },
              {
                "id": "tetra_ab_right_d",
                "name": "Vuông tại D"
              }
            ]
          },
          {
            "id": "tetra_ab_right_isos",
            "name": "Đáy là tam giác vuông cân",
            "items": [
              {
                "id": "tetra_ab_right_isos_b",
                "name": "Vuông cân tại B"
              },
              {
                "id": "tetra_ab_right_isos_c",
                "name": "Vuông cân tại C"
              },
              {
                "id": "tetra_ab_right_isos_d",
                "name": "Vuông cân tại D"
              }
            ]
          },
          {
            "id": "tetra_ab_isos",
            "name": "Đáy là tam giác cân",
            "items": [
              {
                "id": "tetra_ab_isos_b",
                "name": "Cân tại B"
              },
              {
                "id": "tetra_ab_isos_c",
                "name": "Cân tại C"
              },
              {
                "id": "tetra_ab_isos_d",
                "name": "Cân tại D"
              }
            ]
          }
        ]
      },
      {
        "id": "tetra_abc",
        "name": "Mặt bên (ABC) vuông góc với đáy",
        "items": [
          {
            "id": "tetra_abc_general",
            "name": "Đáy là tam giác thường"
          },
          {
            "id": "tetra_abc_equilateral",
            "name": "Đáy là tam giác đều"
          },
          {
            "id": "tetra_abc_right",
            "name": "Đáy là tam giác vuông",
            "items": [
              {
                "id": "tetra_abc_right_b",
                "name": "Vuông tại B"
              },
              {
                "id": "tetra_abc_right_c",
                "name": "Vuông tại C"
              },
              {
                "id": "tetra_abc_right_d",
                "name": "Vuông tại D"
              }
            ]
          },
          {
            "id": "tetra_abc_right_isos",
            "name": "Đáy là tam giác vuông cân",
            "items": [
              {
                "id": "tetra_abc_right_isos_b",
                "name": "Vuông cân tại B"
              },
              {
                "id": "tetra_abc_right_isos_c",
                "name": "Vuông cân tại C"
              },
              {
                "id": "tetra_abc_right_isos_d",
                "name": "Vuông cân tại D"
              }
            ]
          },
          {
            "id": "tetra_abc_isos",
            "name": "Đáy là tam giác cân",
            "items": [
              {
                "id": "tetra_abc_isos_b",
                "name": "Cân tại B"
              },
              {
                "id": "tetra_abc_isos_c",
                "name": "Cân tại C"
              },
              {
                "id": "tetra_abc_isos_d",
                "name": "Cân tại D"
              }
            ]
          }
        ]
      }
    ],
    "items": [
      {
        "id": "tetra_regular",
        "name": "Tứ diện đều"
      },
      {
        "id": "tetra_right",
        "name": "Tứ diện vuông (O.ABC)"
      }
    ]
  },
  {
    "id": "prism_right",
    "name": "Khối lăng trụ đứng",
    "icon": "🏛️",
    "subgroups": [
      {
        "id": "prism_right_quad",
        "name": "Tùy chọn đáy là tứ giác",
        "items": [
          {
            "id": "prism_r_square",
            "name": "Đáy là hình vuông"
          },
          {
            "id": "prism_r_rect",
            "name": "Đáy là hình chữ nhật"
          },
          {
            "id": "prism_r_para",
            "name": "Đáy là hình bình hành"
          },
          {
            "id": "prism_r_rhom",
            "name": "Đáy là hình thoi"
          },
          {
            "id": "prism_r_trap",
            "name": "Đáy là hình thang"
          }
        ]
      },
      {
        "id": "prism_right_tri",
        "name": "Tùy chọn đáy là tam giác",
        "items": [
          {
            "id": "prism_r_t_right",
            "name": "Đáy là tam giác vuông",
            "items": [
              {
                "id": "prism_r_t_right_a",
                "name": "Vuông tại A"
              },
              {
                "id": "prism_r_t_right_b",
                "name": "Vuông tại B"
              },
              {
                "id": "prism_r_t_right_c",
                "name": "Vuông tại C"
              }
            ]
          },
          {
            "id": "prism_r_t_right_isos",
            "name": "Đáy là tam giác vuông cân",
            "items": [
              {
                "id": "prism_r_t_right_isos_a",
                "name": "Vuông cân tại A"
              },
              {
                "id": "prism_r_t_right_isos_b",
                "name": "Vuông cân tại B"
              },
              {
                "id": "prism_r_t_right_isos_c",
                "name": "Vuông cân tại C"
              }
            ]
          },
          {
            "id": "prism_r_t_isos",
            "name": "Đáy là tam giác cân",
            "items": [
              {
                "id": "prism_r_t_isos_a",
                "name": "Cân tại A"
              },
              {
                "id": "prism_r_t_isos_b",
                "name": "Cân tại B"
              },
              {
                "id": "prism_r_t_isos_c",
                "name": "Cân tại C"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "prism_oblique",
    "name": "Khối lăng trụ xiên",
    "icon": "📐",
    "subgroups": [
      {
        "id": "prism_oblique_quad",
        "name": "Tùy chọn đáy là tứ giác",
        "items": [
          {
            "id": "prism_o_square",
            "name": "Đáy là hình vuông"
          },
          {
            "id": "prism_o_rect",
            "name": "Đáy là hình chữ nhật"
          },
          {
            "id": "prism_o_para",
            "name": "Đáy là hình bình hành"
          },
          {
            "id": "prism_o_rhom",
            "name": "Đáy là hình thoi"
          },
          {
            "id": "prism_o_trap",
            "name": "Đáy là hình thang"
          }
        ]
      },
      {
        "id": "prism_oblique_tri",
        "name": "Tùy chọn đáy là tam giác",
        "items": [
          {
            "id": "prism_o_t_right",
            "name": "Đáy là tam giác vuông",
            "items": [
              {
                "id": "prism_o_t_right_a",
                "name": "Vuông tại A"
              },
              {
                "id": "prism_o_t_right_b",
                "name": "Vuông tại B"
              },
              {
                "id": "prism_o_t_right_c",
                "name": "Vuông tại C"
              }
            ]
          },
          {
            "id": "prism_o_t_right_isos",
            "name": "Đáy là tam giác vuông cân",
            "items": [
              {
                "id": "prism_o_t_right_isos_a",
                "name": "Vuông cân tại A"
              },
              {
                "id": "prism_o_t_right_isos_b",
                "name": "Vuông cân tại B"
              },
              {
                "id": "prism_o_t_right_isos_c",
                "name": "Vuông cân tại C"
              }
            ]
          },
          {
            "id": "prism_o_t_isos",
            "name": "Đáy là tam giác cân",
            "items": [
              {
                "id": "prism_o_t_isos_a",
                "name": "Cân tại A"
              },
              {
                "id": "prism_o_t_isos_b",
                "name": "Cân tại B"
              },
              {
                "id": "prism_o_t_isos_c",
                "name": "Cân tại C"
              }
            ]
          }
        ]
      }
    ]
  }
];

export const SPACE_MODELS_BY_ID: Record<string, SpaceModelDef> = {
  "quad_parallelogram": {
    "id": "quad_parallelogram",
    "topic": "parallel",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình bình hành",
    "name": "Chóp S.ABCD (đáy hình bình hành)",
    "vertices": {
      "S": [
        -0.5,
        2.5,
        0
      ],
      "A": [
        -1.5,
        -1,
        -1
      ],
      "B": [
        2.5,
        -1,
        -1
      ],
      "C": [
        1.5,
        -1,
        1.5
      ],
      "D": [
        -2.5,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_rectangle": {
    "id": "quad_rectangle",
    "topic": "parallel",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình chữ nhật",
    "name": "Chóp S.ABCD (đáy hình chữ nhật)",
    "vertices": {
      "S": [
        -0.6,
        2.5,
        -0.6
      ],
      "A": [
        -1.8,
        -1,
        -1
      ],
      "B": [
        1.8,
        -1,
        -1
      ],
      "C": [
        1.8,
        -1,
        1.5
      ],
      "D": [
        -1.8,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_square": {
    "id": "quad_square",
    "topic": "parallel",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình vuông",
    "name": "Chóp S.ABCD (đáy hình vuông)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.5
      ],
      "A": [
        -1.5,
        -1,
        -1.5
      ],
      "B": [
        1.5,
        -1,
        -1.5
      ],
      "C": [
        1.5,
        -1,
        1.5
      ],
      "D": [
        -1.5,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_rhombus": {
    "id": "quad_rhombus",
    "topic": "parallel",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thoi",
    "name": "Chóp S.ABCD (đáy hình thoi)",
    "vertices": {
      "S": [
        -0.6,
        2.5,
        -0.6
      ],
      "A": [
        -1.2,
        -1,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "C": [
        -0.12,
        -1,
        1.4
      ],
      "D": [
        -3.32,
        -1,
        1.4
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_arbitrary": {
    "id": "quad_arbitrary",
    "topic": "parallel",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là tứ giác bất kì",
    "name": "Chóp S.ABCD (đáy tứ giác bất kì)",
    "vertices": {
      "S": [
        -0.4,
        2.8,
        -0.4
      ],
      "A": [
        -2,
        -1,
        -1.2
      ],
      "B": [
        2.6,
        -1,
        -0.8
      ],
      "C": [
        1.8,
        -1,
        1.6
      ],
      "D": [
        -2.2,
        -1,
        1.2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_trapezoid": {
    "id": "quad_trapezoid",
    "topic": "parallel",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thang thường",
    "name": "Chóp S.ABCD (đáy hình thang thường)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.6
      ],
      "A": [
        -1.5,
        -1,
        -1
      ],
      "B": [
        2.5,
        -1,
        -1
      ],
      "C": [
        1,
        -1,
        1.5
      ],
      "D": [
        -1.6,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_trapezoid_ab_2cd": {
    "id": "quad_trapezoid_ab_2cd",
    "topic": "parallel",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thang có AB=2CD",
    "name": "Chóp S.ABCD (đáy hình thang AB=2CD)",
    "vertices": {
      "S": [
        -0.6,
        2.6,
        -0.6
      ],
      "A": [
        -2,
        -1,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "C": [
        0.5,
        -1,
        1.5
      ],
      "D": [
        -1.5,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tri_general": {
    "id": "tri_general",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác thường",
    "name": "Chóp S.ABC (đáy tam giác thường)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.4
      ],
      "A": [
        -1.6,
        -1,
        -1
      ],
      "B": [
        2.2,
        -1,
        -0.8
      ],
      "C": [
        0.2,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_right_a": {
    "id": "tri_right_a",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại A",
    "name": "Chóp S.ABC (đáy vuông tại A)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.3
      ],
      "A": [
        -1.2,
        -1,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "C": [
        -1.2,
        -1,
        1.6
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_right_b": {
    "id": "tri_right_b",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "Chóp S.ABC (đáy vuông tại B)",
    "vertices": {
      "S": [
        -0.6,
        2.6,
        -0.4
      ],
      "A": [
        -2,
        -1,
        -1
      ],
      "B": [
        1.5,
        -1,
        -1
      ],
      "C": [
        1.5,
        -1,
        1.6
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_right_c": {
    "id": "tri_right_c",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "Chóp S.ABC (đáy vuông tại C)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.4
      ],
      "A": [
        -1.8,
        -1,
        -0.5
      ],
      "B": [
        2,
        -1,
        -0.3
      ],
      "C": [
        0,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_right_isos_a": {
    "id": "tri_right_isos_a",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại A",
    "name": "Chóp S.ABC (đáy vuông cân tại A)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.3
      ],
      "A": [
        -1.2,
        -1,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "C": [
        -1.2,
        -1,
        2.2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_right_isos_b": {
    "id": "tri_right_isos_b",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "Chóp S.ABC (đáy vuông cân tại B)",
    "vertices": {
      "S": [
        -0.6,
        2.6,
        -0.4
      ],
      "A": [
        -2,
        -1,
        -1
      ],
      "B": [
        1.5,
        -1,
        -1
      ],
      "C": [
        1.5,
        -1,
        2.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_right_isos_c": {
    "id": "tri_right_isos_c",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "Chóp S.ABC (đáy vuông cân tại C)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.4
      ],
      "A": [
        -1.5,
        -1,
        -0.5
      ],
      "B": [
        1.5,
        -1,
        -0.5
      ],
      "C": [
        0,
        -1,
        1
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_equilateral": {
    "id": "tri_equilateral",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác đều",
    "name": "Chóp S.ABC (đáy tam giác đều)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.3
      ],
      "A": [
        -1.8,
        -1,
        -1
      ],
      "B": [
        1.8,
        -1,
        -1
      ],
      "C": [
        0,
        -1,
        2.12
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_isosceles_a": {
    "id": "tri_isosceles_a",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại A",
    "name": "Chóp S.ABC (đáy cân tại A)",
    "vertices": {
      "S": [
        -0.6,
        2.6,
        -0.4
      ],
      "A": [
        -1.5,
        -1,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "C": [
        0.95,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_isosceles_b": {
    "id": "tri_isosceles_b",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại B",
    "name": "Chóp S.ABC (đáy cân tại B)",
    "vertices": {
      "S": [
        -0.6,
        2.6,
        -0.4
      ],
      "A": [
        -1.5,
        -1,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "C": [
        -0.45,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_isosceles_c": {
    "id": "tri_isosceles_c",
    "topic": "parallel",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại C",
    "name": "Chóp S.ABC (đáy cân tại C)",
    "vertices": {
      "S": [
        -0.5,
        2.6,
        -0.4
      ],
      "A": [
        -1.8,
        -1,
        -1
      ],
      "B": [
        1.8,
        -1,
        -1
      ],
      "C": [
        0,
        -1,
        1.6
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tetra_general": {
    "id": "tetra_general",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác thường",
    "name": "Tứ diện ABCD (đáy BCD thường)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.4
      ],
      "B": [
        -1.6,
        -1,
        -1
      ],
      "C": [
        2.2,
        -1,
        -0.8
      ],
      "D": [
        0.2,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_right_b": {
    "id": "tetra_right_b",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác vuông tại B",
    "name": "Tứ diện ABCD (đáy BCD vuông tại B)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.3
      ],
      "B": [
        -1.2,
        -1,
        -1
      ],
      "C": [
        2,
        -1,
        -1
      ],
      "D": [
        -1.2,
        -1,
        1.6
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_right_c": {
    "id": "tetra_right_c",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác vuông tại C",
    "name": "Tứ diện ABCD (đáy BCD vuông tại C)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.3
      ],
      "B": [
        -2,
        -1,
        -1
      ],
      "C": [
        1.5,
        -1,
        -1
      ],
      "D": [
        1.5,
        -1,
        1.6
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_right_d": {
    "id": "tetra_right_d",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác vuông tại D",
    "name": "Tứ diện ABCD (đáy BCD vuông tại D)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.4
      ],
      "B": [
        -1.8,
        -1,
        -0.5
      ],
      "C": [
        2,
        -1,
        -0.3
      ],
      "D": [
        0,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_right_isos_b": {
    "id": "tetra_right_isos_b",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác vuông cân tại B",
    "name": "Tứ diện ABCD (đáy BCD vuông cân tại B)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.3
      ],
      "B": [
        -1.2,
        -1,
        -1
      ],
      "C": [
        2,
        -1,
        -1
      ],
      "D": [
        -1.2,
        -1,
        2.2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_right_isos_c": {
    "id": "tetra_right_isos_c",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác vuông cân tại C",
    "name": "Tứ diện ABCD (đáy BCD vuông cân tại C)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.3
      ],
      "B": [
        -2,
        -1,
        -1
      ],
      "C": [
        1.5,
        -1,
        -1
      ],
      "D": [
        1.5,
        -1,
        2.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_right_isos_d": {
    "id": "tetra_right_isos_d",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác vuông cân tại D",
    "name": "Tứ diện ABCD (đáy BCD vuông cân tại D)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.4
      ],
      "B": [
        -1.5,
        -1,
        -0.5
      ],
      "C": [
        1.5,
        -1,
        -0.5
      ],
      "D": [
        0,
        -1,
        1
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_equilateral": {
    "id": "tetra_equilateral",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác đều",
    "name": "Tứ diện ABCD (đáy BCD đều)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.3
      ],
      "B": [
        -1.8,
        -1,
        -1
      ],
      "C": [
        1.8,
        -1,
        -1
      ],
      "D": [
        0,
        -1,
        2.12
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_isosceles_b": {
    "id": "tetra_isosceles_b",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác cân tại B",
    "name": "Tứ diện ABCD (đáy BCD cân tại B)",
    "vertices": {
      "A": [
        -0.6,
        2.6,
        -0.4
      ],
      "B": [
        -1.5,
        -1,
        -1
      ],
      "C": [
        2,
        -1,
        -1
      ],
      "D": [
        0.95,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_isosceles_c": {
    "id": "tetra_isosceles_c",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác cân tại C",
    "name": "Tứ diện ABCD (đáy BCD cân tại C)",
    "vertices": {
      "A": [
        -0.6,
        2.6,
        -0.4
      ],
      "B": [
        -1.5,
        -1,
        -1
      ],
      "C": [
        2,
        -1,
        -1
      ],
      "D": [
        -0.45,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_isosceles_d": {
    "id": "tetra_isosceles_d",
    "topic": "parallel",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy BCD là tam giác cân tại D",
    "name": "Tứ diện ABCD (đáy BCD cân tại D)",
    "vertices": {
      "A": [
        -0.5,
        2.6,
        -0.4
      ],
      "B": [
        -1.8,
        -1,
        -1
      ],
      "C": [
        1.8,
        -1,
        -1
      ],
      "D": [
        0,
        -1,
        1.6
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "prism_right_square": {
    "id": "prism_right_square",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình vuông",
    "name": "Lăng trụ đứng (đáy hình vuông)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -1.5
      ],
      "A'": [
        -1.5,
        1.6,
        -1.5
      ],
      "B": [
        1.5,
        -1,
        -1.5
      ],
      "B'": [
        1.5,
        1.6,
        -1.5
      ],
      "C": [
        1.5,
        -1,
        1.5
      ],
      "C'": [
        1.5,
        1.6,
        1.5
      ],
      "D": [
        -1.5,
        -1,
        1.5
      ],
      "D'": [
        -1.5,
        1.6,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_right_rectangle": {
    "id": "prism_right_rectangle",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình chữ nhật",
    "name": "Lăng trụ đứng (đáy hình chữ nhật)",
    "vertices": {
      "A": [
        -1.8,
        -1,
        -1
      ],
      "A'": [
        -1.8,
        1.6,
        -1
      ],
      "B": [
        1.8,
        -1,
        -1
      ],
      "B'": [
        1.8,
        1.6,
        -1
      ],
      "C": [
        1.8,
        -1,
        1.5
      ],
      "C'": [
        1.8,
        1.6,
        1.5
      ],
      "D": [
        -1.8,
        -1,
        1.5
      ],
      "D'": [
        -1.8,
        1.6,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_right_parallelogram": {
    "id": "prism_right_parallelogram",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình bình hành",
    "name": "Lăng trụ đứng (đáy hình bình hành)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -1
      ],
      "A'": [
        -1.5,
        1.6,
        -1
      ],
      "B": [
        2.5,
        -1,
        -1
      ],
      "B'": [
        2.5,
        1.6,
        -1
      ],
      "C": [
        1.5,
        -1,
        1.5
      ],
      "C'": [
        1.5,
        1.6,
        1.5
      ],
      "D": [
        -2.5,
        -1,
        1.5
      ],
      "D'": [
        -2.5,
        1.6,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_right_rhombus": {
    "id": "prism_right_rhombus",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình thoi",
    "name": "Lăng trụ đứng (đáy hình thoi)",
    "vertices": {
      "A": [
        -1.2,
        -1,
        -1
      ],
      "A'": [
        -1.2,
        1.6,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "B'": [
        2,
        1.6,
        -1
      ],
      "C": [
        -0.12,
        -1,
        1.4
      ],
      "C'": [
        -0.12,
        1.6,
        1.4
      ],
      "D": [
        -3.32,
        -1,
        1.4
      ],
      "D'": [
        -3.32,
        1.6,
        1.4
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_right_trapezoid": {
    "id": "prism_right_trapezoid",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình thang",
    "name": "Lăng trụ đứng (đáy hình thang)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -1
      ],
      "A'": [
        -1.5,
        1.6,
        -1
      ],
      "B": [
        2.5,
        -1,
        -1
      ],
      "B'": [
        2.5,
        1.6,
        -1
      ],
      "C": [
        1,
        -1,
        1.5
      ],
      "C'": [
        1,
        1.6,
        1.5
      ],
      "D": [
        -1.6,
        -1,
        1.5
      ],
      "D'": [
        -1.6,
        1.6,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_right_tri_right_a": {
    "id": "prism_right_tri_right_a",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông tại A",
    "name": "Lăng trụ đứng (đáy vuông tại A)",
    "vertices": {
      "A": [
        -1.2,
        -1,
        -1
      ],
      "A'": [
        -1.2,
        1.6,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "B'": [
        2,
        1.6,
        -1
      ],
      "C": [
        -1.2,
        -1,
        1.6
      ],
      "C'": [
        -1.2,
        1.6,
        1.6
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_right_tri_right_b": {
    "id": "prism_right_tri_right_b",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "Lăng trụ đứng (đáy vuông tại B)",
    "vertices": {
      "A": [
        -2,
        -1,
        -1
      ],
      "A'": [
        -2,
        1.6,
        -1
      ],
      "B": [
        1.5,
        -1,
        -1
      ],
      "B'": [
        1.5,
        1.6,
        -1
      ],
      "C": [
        1.5,
        -1,
        1.6
      ],
      "C'": [
        1.5,
        1.6,
        1.6
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_right_tri_right_c": {
    "id": "prism_right_tri_right_c",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "Lăng trụ đứng (đáy vuông tại C)",
    "vertices": {
      "A": [
        -1.8,
        -1,
        -0.5
      ],
      "A'": [
        -1.8,
        1.6,
        -0.5
      ],
      "B": [
        2,
        -1,
        -0.3
      ],
      "B'": [
        2,
        1.6,
        -0.3
      ],
      "C": [
        0,
        -1,
        1.5
      ],
      "C'": [
        0,
        1.6,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_right_tri_right_isos_a": {
    "id": "prism_right_tri_right_isos_a",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông cân tại A",
    "name": "Lăng trụ đứng (đáy vuông cân tại A)",
    "vertices": {
      "A": [
        -1.2,
        -1,
        -1
      ],
      "A'": [
        -1.2,
        1.6,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "B'": [
        2,
        1.6,
        -1
      ],
      "C": [
        -1.2,
        -1,
        2.2
      ],
      "C'": [
        -1.2,
        1.6,
        2.2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_right_tri_right_isos_b": {
    "id": "prism_right_tri_right_isos_b",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "Lăng trụ đứng (đáy vuông cân tại B)",
    "vertices": {
      "A": [
        -2,
        -1,
        -1
      ],
      "A'": [
        -2,
        1.6,
        -1
      ],
      "B": [
        1.5,
        -1,
        -1
      ],
      "B'": [
        1.5,
        1.6,
        -1
      ],
      "C": [
        1.5,
        -1,
        2.5
      ],
      "C'": [
        1.5,
        1.6,
        2.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_right_tri_right_isos_c": {
    "id": "prism_right_tri_right_isos_c",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "Lăng trụ đứng (đáy vuông cân tại C)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -0.5
      ],
      "A'": [
        -1.5,
        1.6,
        -0.5
      ],
      "B": [
        1.5,
        -1,
        -0.5
      ],
      "B'": [
        1.5,
        1.6,
        -0.5
      ],
      "C": [
        0,
        -1,
        1
      ],
      "C'": [
        0,
        1.6,
        1
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_right_tri_isosceles_a": {
    "id": "prism_right_tri_isosceles_a",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác cân tại A",
    "name": "Lăng trụ đứng (đáy cân tại A)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -1
      ],
      "A'": [
        -1.5,
        1.6,
        -1
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "B'": [
        2,
        1.6,
        -1
      ],
      "C": [
        0.95,
        -1,
        1.5
      ],
      "C'": [
        0.95,
        1.6,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_right_tri_isosceles_b": {
    "id": "prism_right_tri_isosceles_b",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác cân tại B",
    "name": "Lăng trụ đứng (đáy cân tại B)",
    "vertices": {
      "A": [
        -2,
        -1,
        -0.5
      ],
      "A'": [
        -2,
        1.6,
        -0.5
      ],
      "B": [
        1.5,
        -1,
        -1
      ],
      "B'": [
        1.5,
        1.6,
        -1
      ],
      "C": [
        0.2,
        -1,
        1.5
      ],
      "C'": [
        0.2,
        1.6,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_right_tri_isosceles_c": {
    "id": "prism_right_tri_isosceles_c",
    "topic": "parallel",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác cân tại C",
    "name": "Lăng trụ đứng (đáy cân tại C)",
    "vertices": {
      "A": [
        -1.8,
        -1,
        -0.8
      ],
      "A'": [
        -1.8,
        1.6,
        -0.8
      ],
      "B": [
        1.8,
        -1,
        -0.8
      ],
      "B'": [
        1.8,
        1.6,
        -0.8
      ],
      "C": [
        0,
        -1,
        1.6
      ],
      "C'": [
        0,
        1.6,
        1.6
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_square": {
    "id": "prism_oblique_square",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình vuông",
    "name": "Lăng trụ xiên (đáy hình vuông)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -1.5
      ],
      "A'": [
        -0.8,
        1.5,
        -1.1
      ],
      "B": [
        1.5,
        -1,
        -1.5
      ],
      "B'": [
        2.2,
        1.5,
        -1.1
      ],
      "C": [
        1.5,
        -1,
        1.5
      ],
      "C'": [
        2.2,
        1.5,
        1.9
      ],
      "D": [
        -1.5,
        -1,
        1.5
      ],
      "D'": [
        -0.8,
        1.5,
        1.9
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_oblique_rectangle": {
    "id": "prism_oblique_rectangle",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình chữ nhật",
    "name": "Lăng trụ xiên (đáy hình chữ nhật)",
    "vertices": {
      "A": [
        -1.8,
        -1,
        -1
      ],
      "A'": [
        -1.1,
        1.5,
        -0.6
      ],
      "B": [
        1.8,
        -1,
        -1
      ],
      "B'": [
        2.5,
        1.5,
        -0.6
      ],
      "C": [
        1.8,
        -1,
        1.5
      ],
      "C'": [
        2.5,
        1.5,
        1.9
      ],
      "D": [
        -1.8,
        -1,
        1.5
      ],
      "D'": [
        -1.1,
        1.5,
        1.9
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_oblique_parallelogram": {
    "id": "prism_oblique_parallelogram",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình bình hành",
    "name": "Lăng trụ xiên (đáy hình bình hành)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -1
      ],
      "A'": [
        -0.8,
        1.5,
        -0.6
      ],
      "B": [
        2.5,
        -1,
        -1
      ],
      "B'": [
        3.2,
        1.5,
        -0.6
      ],
      "C": [
        1.5,
        -1,
        1.5
      ],
      "C'": [
        2.2,
        1.5,
        1.9
      ],
      "D": [
        -2.5,
        -1,
        1.5
      ],
      "D'": [
        -1.8,
        1.5,
        1.9
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_oblique_rhombus": {
    "id": "prism_oblique_rhombus",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình thoi",
    "name": "Lăng trụ xiên (đáy hình thoi)",
    "vertices": {
      "A": [
        -1.2,
        -1,
        -1
      ],
      "A'": [
        -0.5,
        1.5,
        -0.6
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "B'": [
        2.7,
        1.5,
        -0.6
      ],
      "C": [
        -0.12,
        -1,
        1.4
      ],
      "C'": [
        0.58,
        1.5,
        1.8
      ],
      "D": [
        -3.32,
        -1,
        1.4
      ],
      "D'": [
        -2.62,
        1.5,
        1.8
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_oblique_trapezoid": {
    "id": "prism_oblique_trapezoid",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình thang",
    "name": "Lăng trụ xiên (đáy hình thang)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -1
      ],
      "A'": [
        -0.8,
        1.5,
        -0.6
      ],
      "B": [
        2.5,
        -1,
        -1
      ],
      "B'": [
        3.2,
        1.5,
        -0.6
      ],
      "C": [
        1,
        -1,
        1.5
      ],
      "C'": [
        1.7,
        1.5,
        1.9
      ],
      "D": [
        -1.6,
        -1,
        1.5
      ],
      "D'": [
        -0.9,
        1.5,
        1.9
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_oblique_tri_right_a": {
    "id": "prism_oblique_tri_right_a",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông tại A",
    "name": "Lăng trụ xiên (đáy vuông tại A)",
    "vertices": {
      "A": [
        -1.2,
        -1,
        -1
      ],
      "A'": [
        -0.5,
        1.5,
        -0.6
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "B'": [
        2.7,
        1.5,
        -0.6
      ],
      "C": [
        -1.2,
        -1,
        1.6
      ],
      "C'": [
        -0.5,
        1.5,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_tri_right_b": {
    "id": "prism_oblique_tri_right_b",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "Lăng trụ xiên (đáy vuông tại B)",
    "vertices": {
      "A": [
        -2,
        -1,
        -1
      ],
      "A'": [
        -1.3,
        1.5,
        -0.6
      ],
      "B": [
        1.5,
        -1,
        -1
      ],
      "B'": [
        2.2,
        1.5,
        -0.6
      ],
      "C": [
        1.5,
        -1,
        1.6
      ],
      "C'": [
        2.2,
        1.5,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_tri_right_c": {
    "id": "prism_oblique_tri_right_c",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "Lăng trụ xiên (đáy vuông tại C)",
    "vertices": {
      "A": [
        -1.8,
        -1,
        -0.5
      ],
      "A'": [
        -1.1,
        1.5,
        -0.1
      ],
      "B": [
        2,
        -1,
        -0.3
      ],
      "B'": [
        2.7,
        1.5,
        0.1
      ],
      "C": [
        0,
        -1,
        1.5
      ],
      "C'": [
        0.7,
        1.5,
        1.9
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_tri_right_isos_a": {
    "id": "prism_oblique_tri_right_isos_a",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông cân tại A",
    "name": "Lăng trụ xiên (đáy vuông cân tại A)",
    "vertices": {
      "A": [
        -1.2,
        -1,
        -1
      ],
      "A'": [
        -0.5,
        1.5,
        -0.6
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "B'": [
        2.7,
        1.5,
        -0.6
      ],
      "C": [
        -1.2,
        -1,
        2.2
      ],
      "C'": [
        -0.5,
        1.5,
        2.6
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_tri_right_isos_b": {
    "id": "prism_oblique_tri_right_isos_b",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "Lăng trụ xiên (đáy vuông cân tại B)",
    "vertices": {
      "A": [
        -2,
        -1,
        -1
      ],
      "A'": [
        -1.3,
        1.5,
        -0.6
      ],
      "B": [
        1.5,
        -1,
        -1
      ],
      "B'": [
        2.2,
        1.5,
        -0.6
      ],
      "C": [
        1.5,
        -1,
        2.5
      ],
      "C'": [
        2.2,
        1.5,
        2.9
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_tri_right_isos_c": {
    "id": "prism_oblique_tri_right_isos_c",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "Lăng trụ xiên (đáy vuông cân tại C)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -0.5
      ],
      "A'": [
        -0.8,
        1.5,
        -0.1
      ],
      "B": [
        1.5,
        -1,
        -0.5
      ],
      "B'": [
        2.2,
        1.5,
        -0.1
      ],
      "C": [
        0,
        -1,
        1
      ],
      "C'": [
        0.7,
        1.5,
        1.4
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_tri_isosceles_a": {
    "id": "prism_oblique_tri_isosceles_a",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác cân tại A",
    "name": "Lăng trụ xiên (đáy cân tại A)",
    "vertices": {
      "A": [
        -1.5,
        -1,
        -1
      ],
      "A'": [
        -0.8,
        1.5,
        -0.6
      ],
      "B": [
        2,
        -1,
        -1
      ],
      "B'": [
        2.7,
        1.5,
        -0.6
      ],
      "C": [
        0.95,
        -1,
        1.5
      ],
      "C'": [
        1.65,
        1.5,
        1.9
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_tri_isosceles_b": {
    "id": "prism_oblique_tri_isosceles_b",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác cân tại B",
    "name": "Lăng trụ xiên (đáy cân tại B)",
    "vertices": {
      "A": [
        -2,
        -1,
        -0.5
      ],
      "A'": [
        -1.3,
        1.5,
        -0.1
      ],
      "B": [
        1.5,
        -1,
        -1
      ],
      "B'": [
        2.2,
        1.5,
        -0.6
      ],
      "C": [
        0.2,
        -1,
        1.5
      ],
      "C'": [
        0.9,
        1.5,
        1.9
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_oblique_tri_isosceles_c": {
    "id": "prism_oblique_tri_isosceles_c",
    "topic": "parallel",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác cân tại C",
    "name": "Lăng trụ xiên (đáy cân tại C)",
    "vertices": {
      "A": [
        -1.8,
        -1,
        -0.8
      ],
      "A'": [
        -1.1,
        1.5,
        -0.4
      ],
      "B": [
        1.8,
        -1,
        -0.8
      ],
      "B'": [
        2.5,
        1.5,
        -0.4
      ],
      "C": [
        0,
        -1,
        1.6
      ],
      "C'": [
        0.7,
        1.5,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "quad_sa_parallelogram": {
    "id": "quad_sa_parallelogram",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình bình hành",
    "name": "S.ABCD (Đáy là hình bình hành)",
    "vertices": {
      "S": [
        -1.5,
        2.5,
        -1
      ],
      "A": [
        -1.5,
        -1,
        -1
      ],
      "B": [
        2.5,
        -1,
        -1
      ],
      "D": [
        -2.5,
        -1,
        1.5
      ],
      "C": [
        1.5,
        -1,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "D"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_sa_square": {
    "id": "quad_sa_square",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình vuông",
    "name": "S.ABCD (Đáy là hình vuông)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        2,
        0,
        0
      ],
      "D": [
        0,
        0,
        2
      ],
      "C": [
        2,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "D"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_sa_rectangle": {
    "id": "quad_sa_rectangle",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình chữ nhật",
    "name": "S.ABCD (Đáy là hình chữ nhật)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "D": [
        0,
        0,
        2
      ],
      "C": [
        3,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "D"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_sa_rhombus": {
    "id": "quad_sa_rhombus",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thoi",
    "name": "S.ABCD (Đáy là hình thoi)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        2,
        0,
        0
      ],
      "D": [
        1,
        0,
        1.732
      ],
      "C": [
        3,
        0,
        1.732
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "D"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_sa_arbitrary": {
    "id": "quad_sa_arbitrary",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là tứ giác bất kì",
    "name": "S.ABCD (Đáy là tứ giác bất kì)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "D": [
        1,
        0,
        3
      ],
      "C": [
        4,
        0,
        1
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "D"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_sa_trapezoid": {
    "id": "quad_sa_trapezoid",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thang",
    "name": "S.ABCD (Đáy là hình thang)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        4,
        0,
        0
      ],
      "D": [
        1,
        0,
        2
      ],
      "C": [
        2.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "D"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_sa_trapezoid_2": {
    "id": "quad_sa_trapezoid_2",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thang có AB = 2CD",
    "name": "S.ABCD (Đáy là hình thang có AB = 2CD)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        4,
        0,
        0
      ],
      "D": [
        1,
        0,
        2
      ],
      "C": [
        3,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "D"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "quad_sab_parallelogram": {
    "id": "quad_sab_parallelogram",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình bình hành",
    "name": "S.ABCD (Đáy là hình bình hành)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "D": [
        -0.5,
        0,
        2
      ],
      "C": [
        2.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D",
      "H"
    ]
  },
  "quad_sab_square": {
    "id": "quad_sab_square",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình vuông",
    "name": "S.ABCD (Đáy là hình vuông)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "D": [
        -1.5,
        0,
        3
      ],
      "C": [
        1.5,
        0,
        3
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D",
      "H"
    ]
  },
  "quad_sab_rectangle": {
    "id": "quad_sab_rectangle",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình chữ nhật",
    "name": "S.ABCD (Đáy là hình chữ nhật)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "D": [
        -1.5,
        0,
        2
      ],
      "C": [
        1.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D",
      "H"
    ]
  },
  "quad_sab_rhombus": {
    "id": "quad_sab_rhombus",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thoi",
    "name": "S.ABCD (Đáy là hình thoi)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "D": [
        -0.5,
        0,
        2.8
      ],
      "C": [
        2.5,
        0,
        2.8
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D",
      "H"
    ]
  },
  "quad_sab_arbitrary": {
    "id": "quad_sab_arbitrary",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là tứ giác bất kì",
    "name": "S.ABCD (Đáy là tứ giác bất kì)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        2,
        0,
        0
      ],
      "H": [
        0.25,
        0,
        0
      ],
      "D": [
        -1,
        0,
        2
      ],
      "C": [
        3,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D",
      "H"
    ]
  },
  "quad_sab_trapezoid": {
    "id": "quad_sab_trapezoid",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thang",
    "name": "S.ABCD (Đáy là hình thang)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        2.5,
        0,
        0
      ],
      "H": [
        0.5,
        0,
        0
      ],
      "D": [
        -0.5,
        0,
        2
      ],
      "C": [
        1.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D",
      "H"
    ]
  },
  "quad_sab_trapezoid_2": {
    "id": "quad_sab_trapezoid_2",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Đáy là hình thang có AB = 2CD",
    "name": "S.ABCD (Đáy là hình thang có AB = 2CD)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -2,
        0,
        0
      ],
      "B": [
        2,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "D": [
        -1,
        0,
        2
      ],
      "C": [
        1,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D",
      "H"
    ]
  },
  "quad_regular": {
    "id": "quad_regular",
    "topic": "perpendicular",
    "categoryName": "Chóp tứ giác S.ABCD",
    "subName": "Khối chóp tứ giác đều",
    "name": "Khối chóp tứ giác đều",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        -1.5
      ],
      "B": [
        1.5,
        0,
        -1.5
      ],
      "C": [
        1.5,
        0,
        1.5
      ],
      "O": [
        0,
        0,
        0
      ],
      "D": [
        -1.5,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "D"
      ],
      [
        "S",
        "D",
        "A"
      ],
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "S",
        "D"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A",
        "C"
      ],
      [
        "B",
        "D"
      ],
      [
        "S",
        "O"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "O",
        "A"
      ],
      [
        "S",
        "O",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "D",
      "O"
    ]
  },
  "tri_sa_general": {
    "id": "tri_sa_general",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác thường",
    "name": "S.ABC (Đáy là tam giác thường)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        1,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_equilateral": {
    "id": "tri_sa_equilateral",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác đều",
    "name": "S.ABC (Đáy là tam giác đều)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        2.598
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_right_a": {
    "id": "tri_sa_right_a",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại A",
    "name": "S.ABC (Đáy là tam giác vuông tại A)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        0,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_right_b": {
    "id": "tri_sa_right_b",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "S.ABC (Đáy là tam giác vuông tại B)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        3,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_right_c": {
    "id": "tri_sa_right_c",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "S.ABC (Đáy là tam giác vuông tại C)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_right_isos_a": {
    "id": "tri_sa_right_isos_a",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại A",
    "name": "S.ABC (Đáy là tam giác vuông cân tại A)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        0,
        0,
        3
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ],
      [
        "B",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_right_isos_b": {
    "id": "tri_sa_right_isos_b",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "S.ABC (Đáy là tam giác vuông cân tại B)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        3,
        0,
        3
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_right_isos_c": {
    "id": "tri_sa_right_isos_c",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "S.ABC (Đáy là tam giác vuông cân tại C)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ],
      [
        "A",
        "C",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_isos_a": {
    "id": "tri_sa_isos_a",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại A",
    "name": "S.ABC (Đáy là tam giác cân tại A)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        2,
        0,
        2
      ],
      "C": [
        -2,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_isos_b": {
    "id": "tri_sa_isos_b",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại B",
    "name": "S.ABC (Đáy là tam giác cân tại B)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        3,
        0,
        3
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sa_isos_c": {
    "id": "tri_sa_isos_c",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại C",
    "name": "S.ABC (Đáy là tam giác cân tại C)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        0
      ],
      "B": [
        4,
        0,
        0
      ],
      "C": [
        2,
        0,
        3
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tri_sab_general": {
    "id": "tri_sab_general",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác thường",
    "name": "S.ABC (Đáy là tam giác thường)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        0.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_equilateral": {
    "id": "tri_sab_equilateral",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác đều",
    "name": "S.ABC (Đáy là tam giác đều)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        0,
        0,
        2.598
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_right_a": {
    "id": "tri_sab_right_a",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại A",
    "name": "S.ABC (Đáy là tam giác vuông tại A)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        -1.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_right_b": {
    "id": "tri_sab_right_b",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "S.ABC (Đáy là tam giác vuông tại B)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_right_c": {
    "id": "tri_sab_right_c",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "S.ABC (Đáy là tam giác vuông tại C)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        0,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_right_isos_a": {
    "id": "tri_sab_right_isos_a",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại A",
    "name": "S.ABC (Đáy là tam giác vuông cân tại A)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        -1.5,
        0,
        3
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ],
      [
        "B",
        "A",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_right_isos_b": {
    "id": "tri_sab_right_isos_b",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "S.ABC (Đáy là tam giác vuông cân tại B)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        3
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_right_isos_c": {
    "id": "tri_sab_right_isos_c",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "S.ABC (Đáy là tam giác vuông cân tại C)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        0,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ],
      [
        "A",
        "C",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_isos_a": {
    "id": "tri_sab_isos_a",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại A",
    "name": "S.ABC (Đáy là tam giác cân tại A)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        0,
        0,
        2.598
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_isos_b": {
    "id": "tri_sab_isos_b",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại B",
    "name": "S.ABC (Đáy là tam giác cân tại B)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        0,
        0,
        2.598
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_sab_isos_c": {
    "id": "tri_sab_isos_c",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Đáy là tam giác cân tại C",
    "name": "S.ABC (Đáy là tam giác cân tại C)",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        -1.5,
        0,
        0
      ],
      "B": [
        1.5,
        0,
        0
      ],
      "H": [
        0,
        0,
        0
      ],
      "C": [
        0,
        0,
        2
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "S",
        "H"
      ]
    ],
    "rightAngles": [
      [
        "S",
        "H",
        "A"
      ],
      [
        "S",
        "H",
        "B"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C",
      "H"
    ]
  },
  "tri_regular": {
    "id": "tri_regular",
    "topic": "perpendicular",
    "categoryName": "Chóp tam giác S.ABC",
    "subName": "Khối chóp tam giác đều",
    "name": "Khối chóp tam giác đều",
    "vertices": {
      "S": [
        0,
        3,
        0
      ],
      "A": [
        0,
        0,
        1.732
      ],
      "B": [
        -1.5,
        0,
        -0.866
      ],
      "C": [
        1.5,
        0,
        -0.866
      ]
    },
    "faces": [
      [
        "S",
        "A",
        "B"
      ],
      [
        "S",
        "B",
        "C"
      ],
      [
        "S",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "S",
        "A"
      ],
      [
        "S",
        "B"
      ],
      [
        "S",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "S",
      "A",
      "B",
      "C"
    ]
  },
  "tetra_ab_general": {
    "id": "tetra_ab_general",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác thường",
    "name": "ABCD (Đáy là tam giác thường)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        1,
        0,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_equilateral": {
    "id": "tetra_ab_equilateral",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác đều",
    "name": "ABCD (Đáy là tam giác đều)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        1.5,
        0,
        2.598
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_right_b": {
    "id": "tetra_ab_right_b",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "ABCD (Đáy là tam giác vuông tại B)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        0,
        0,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_right_c": {
    "id": "tetra_ab_right_c",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "ABCD (Đáy là tam giác vuông tại C)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        3,
        0,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_right_d": {
    "id": "tetra_ab_right_d",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông tại D",
    "name": "ABCD (Đáy là tam giác vuông tại D)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        1.5,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_right_isos_b": {
    "id": "tetra_ab_right_isos_b",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "ABCD (Đáy là tam giác vuông cân tại B)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        0,
        0,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "rightAngles": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "B",
        "D"
      ],
      [
        "C",
        "B",
        "D"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_right_isos_c": {
    "id": "tetra_ab_right_isos_c",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "ABCD (Đáy là tam giác vuông cân tại C)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        3,
        0,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "rightAngles": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "B",
        "D"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_right_isos_d": {
    "id": "tetra_ab_right_isos_d",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông cân tại D",
    "name": "ABCD (Đáy là tam giác vuông cân tại D)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        1.5,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "rightAngles": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "B",
        "D"
      ],
      [
        "B",
        "D",
        "C"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_isos_b": {
    "id": "tetra_ab_isos_b",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác cân tại B",
    "name": "ABCD (Đáy là tam giác cân tại B)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        2,
        0,
        2
      ],
      "D": [
        -2,
        0,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_isos_c": {
    "id": "tetra_ab_isos_c",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác cân tại C",
    "name": "ABCD (Đáy là tam giác cân tại C)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        3,
        0,
        0
      ],
      "D": [
        3,
        0,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_ab_isos_d": {
    "id": "tetra_ab_isos_d",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác cân tại D",
    "name": "ABCD (Đáy là tam giác cân tại D)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        0,
        0,
        0
      ],
      "C": [
        4,
        0,
        0
      ],
      "D": [
        2,
        0,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_general": {
    "id": "tetra_abc_general",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác thường",
    "name": "ABCD (Đáy là tam giác thường)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        0.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_equilateral": {
    "id": "tetra_abc_equilateral",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác đều",
    "name": "ABCD (Đáy là tam giác đều)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        0,
        0,
        2.598
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_right_b": {
    "id": "tetra_abc_right_b",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "ABCD (Đáy là tam giác vuông tại B)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        -1.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_right_c": {
    "id": "tetra_abc_right_c",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "ABCD (Đáy là tam giác vuông tại C)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        1.5,
        0,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_right_d": {
    "id": "tetra_abc_right_d",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông tại D",
    "name": "ABCD (Đáy là tam giác vuông tại D)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        0,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_right_isos_b": {
    "id": "tetra_abc_right_isos_b",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "ABCD (Đáy là tam giác vuông cân tại B)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        -1.5,
        0,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "rightAngles": [
      [
        "C",
        "B",
        "D"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_right_isos_c": {
    "id": "tetra_abc_right_isos_c",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "ABCD (Đáy là tam giác vuông cân tại C)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        1.5,
        0,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "rightAngles": [
      [
        "B",
        "C",
        "D"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_right_isos_d": {
    "id": "tetra_abc_right_isos_d",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác vuông cân tại D",
    "name": "ABCD (Đáy là tam giác vuông cân tại D)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        0,
        0,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "rightAngles": [
      [
        "B",
        "D",
        "C"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_isos_b": {
    "id": "tetra_abc_isos_b",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác cân tại B",
    "name": "ABCD (Đáy là tam giác cân tại B)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        0,
        0,
        2.598
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_isos_c": {
    "id": "tetra_abc_isos_c",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác cân tại C",
    "name": "ABCD (Đáy là tam giác cân tại C)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        0,
        0,
        2.598
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_abc_isos_d": {
    "id": "tetra_abc_isos_d",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Đáy là tam giác cân tại D",
    "name": "ABCD (Đáy là tam giác cân tại D)",
    "vertices": {
      "A": [
        0,
        3,
        0
      ],
      "B": [
        -1.5,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        0
      ],
      "D": [
        0,
        0,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_regular": {
    "id": "tetra_regular",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Tứ diện đều",
    "name": "Tứ diện đều",
    "vertices": {
      "A": [
        0,
        2.45,
        0
      ],
      "B": [
        0,
        0,
        1.732
      ],
      "C": [
        -1.5,
        0,
        -0.866
      ],
      "D": [
        1.5,
        0,
        -0.866
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A",
        "C",
        "D"
      ],
      [
        "A",
        "D",
        "B"
      ],
      [
        "B",
        "C",
        "D"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "A",
        "C"
      ],
      [
        "A",
        "D"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D"
    ]
  },
  "tetra_right": {
    "id": "tetra_right",
    "topic": "perpendicular",
    "categoryName": "Tứ diện ABCD",
    "subName": "Tứ diện vuông (O.ABC)",
    "name": "Tứ diện vuông (O.ABC)",
    "vertices": {
      "O": [
        0,
        0,
        0
      ],
      "A": [
        0,
        3,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        0,
        0,
        3
      ]
    },
    "faces": [
      [
        "O",
        "A",
        "B"
      ],
      [
        "O",
        "B",
        "C"
      ],
      [
        "O",
        "C",
        "A"
      ],
      [
        "A",
        "B",
        "C"
      ]
    ],
    "edges": [
      [
        "O",
        "A"
      ],
      [
        "O",
        "B"
      ],
      [
        "O",
        "C"
      ],
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ]
    ],
    "labels": [
      "O",
      "A",
      "B",
      "C"
    ]
  },
  "prism_r_square": {
    "id": "prism_r_square",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình vuông",
    "name": "Lăng trụ đứng (Đáy là hình vuông)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        2,
        0,
        0
      ],
      "D": [
        0,
        0,
        2
      ],
      "C": [
        2,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        2,
        3,
        0
      ],
      "D'": [
        0,
        3,
        2
      ],
      "C'": [
        2,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_r_rect": {
    "id": "prism_r_rect",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình chữ nhật",
    "name": "Lăng trụ đứng (Đáy là hình chữ nhật)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "D": [
        0,
        0,
        2
      ],
      "C": [
        3,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "D'": [
        0,
        3,
        2
      ],
      "C'": [
        3,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_r_para": {
    "id": "prism_r_para",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình bình hành",
    "name": "Lăng trụ đứng (Đáy là hình bình hành)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "D": [
        1,
        0,
        2
      ],
      "C": [
        4,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "D'": [
        1,
        3,
        2
      ],
      "C'": [
        4,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_r_rhom": {
    "id": "prism_r_rhom",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình thoi",
    "name": "Lăng trụ đứng (Đáy là hình thoi)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        2,
        0,
        0
      ],
      "D": [
        1,
        0,
        1.732
      ],
      "C": [
        3,
        0,
        1.732
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        2,
        3,
        0
      ],
      "D'": [
        1,
        3,
        1.732
      ],
      "C'": [
        3,
        3,
        1.732
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_r_trap": {
    "id": "prism_r_trap",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là hình thang",
    "name": "Lăng trụ đứng (Đáy là hình thang)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        4,
        0,
        0
      ],
      "D": [
        1,
        0,
        2
      ],
      "C": [
        3,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        4,
        3,
        0
      ],
      "D'": [
        1,
        3,
        2
      ],
      "C'": [
        3,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_r_t_right_a": {
    "id": "prism_r_t_right_a",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông tại A",
    "name": "Lăng trụ đứng (Đáy là tam giác vuông tại A)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        0,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        0,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_r_t_right_b": {
    "id": "prism_r_t_right_b",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "Lăng trụ đứng (Đáy là tam giác vuông tại B)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        3,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        3,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_r_t_right_c": {
    "id": "prism_r_t_right_c",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "Lăng trụ đứng (Đáy là tam giác vuông tại C)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        1.5
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        1.5,
        3,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_r_t_right_isos_a": {
    "id": "prism_r_t_right_isos_a",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông cân tại A",
    "name": "Lăng trụ đứng (Đáy là tam giác vuông cân tại A)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        0,
        0,
        3
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        0,
        3,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "rightAngles": [
      [
        "B",
        "A",
        "C"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_r_t_right_isos_b": {
    "id": "prism_r_t_right_isos_b",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "Lăng trụ đứng (Đáy là tam giác vuông cân tại B)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        3,
        0,
        3
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        3,
        3,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "rightAngles": [
      [
        "A",
        "B",
        "C"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_r_t_right_isos_c": {
    "id": "prism_r_t_right_isos_c",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "Lăng trụ đứng (Đáy là tam giác vuông cân tại C)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        1.5,
        0,
        1.5
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        1.5,
        3,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "rightAngles": [
      [
        "A",
        "C",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_r_t_isos_a": {
    "id": "prism_r_t_isos_a",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác cân tại A",
    "name": "Lăng trụ đứng (Đáy là tam giác cân tại A)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        2,
        0,
        2
      ],
      "C": [
        -2,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        2,
        3,
        2
      ],
      "C'": [
        -2,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_r_t_isos_b": {
    "id": "prism_r_t_isos_b",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác cân tại B",
    "name": "Lăng trụ đứng (Đáy là tam giác cân tại B)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        3,
        0,
        0
      ],
      "C": [
        3,
        0,
        3
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        3,
        3,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_r_t_isos_c": {
    "id": "prism_r_t_isos_c",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ đứng",
    "subName": "Đáy là tam giác cân tại C",
    "name": "Lăng trụ đứng (Đáy là tam giác cân tại C)",
    "vertices": {
      "A": [
        0,
        0,
        0
      ],
      "B": [
        4,
        0,
        0
      ],
      "C": [
        2,
        0,
        3
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        4,
        3,
        0
      ],
      "C'": [
        2,
        3,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_square": {
    "id": "prism_o_square",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình vuông",
    "name": "Lăng trụ xiên (Đáy là hình vuông)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        1,
        0,
        -1
      ],
      "D": [
        -1,
        0,
        1
      ],
      "C": [
        1,
        0,
        1
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        2,
        3,
        0
      ],
      "D'": [
        0,
        3,
        2
      ],
      "C'": [
        2,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_o_rect": {
    "id": "prism_o_rect",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình chữ nhật",
    "name": "Lăng trụ xiên (Đáy là hình chữ nhật)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "D": [
        -1,
        0,
        1
      ],
      "C": [
        2,
        0,
        1
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "D'": [
        0,
        3,
        2
      ],
      "C'": [
        3,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_o_para": {
    "id": "prism_o_para",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình bình hành",
    "name": "Lăng trụ xiên (Đáy là hình bình hành)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "D": [
        0,
        0,
        1
      ],
      "C": [
        3,
        0,
        1
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "D'": [
        1,
        3,
        2
      ],
      "C'": [
        4,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_o_rhom": {
    "id": "prism_o_rhom",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình thoi",
    "name": "Lăng trụ xiên (Đáy là hình thoi)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        1,
        0,
        -1
      ],
      "D": [
        0,
        0,
        0.732
      ],
      "C": [
        2,
        0,
        0.732
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        2,
        3,
        0
      ],
      "D'": [
        1,
        3,
        1.732
      ],
      "C'": [
        3,
        3,
        1.732
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_o_trap": {
    "id": "prism_o_trap",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là hình thang",
    "name": "Lăng trụ xiên (Đáy là hình thang)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        3,
        0,
        -1
      ],
      "D": [
        0,
        0,
        1
      ],
      "C": [
        2,
        0,
        1
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        4,
        3,
        0
      ],
      "D'": [
        1,
        3,
        2
      ],
      "C'": [
        3,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C",
        "D"
      ],
      [
        "A'",
        "B'",
        "C'",
        "D'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "D",
        "D'",
        "C'"
      ],
      [
        "D",
        "A",
        "A'",
        "D'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "D"
      ],
      [
        "D",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "D'"
      ],
      [
        "D'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ],
      [
        "D",
        "D'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "D",
      "A'",
      "B'",
      "C'",
      "D'"
    ]
  },
  "prism_o_t_right_a": {
    "id": "prism_o_t_right_a",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông tại A",
    "name": "Lăng trụ xiên (Đáy là tam giác vuông tại A)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "C": [
        -1,
        0,
        1
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        0,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_t_right_b": {
    "id": "prism_o_t_right_b",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông tại B",
    "name": "Lăng trụ xiên (Đáy là tam giác vuông tại B)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "C": [
        2,
        0,
        1
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        3,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_t_right_c": {
    "id": "prism_o_t_right_c",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông tại C",
    "name": "Lăng trụ xiên (Đáy là tam giác vuông tại C)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "C": [
        0.5,
        0,
        0.5
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        1.5,
        3,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_t_right_isos_a": {
    "id": "prism_o_t_right_isos_a",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông cân tại A",
    "name": "Lăng trụ xiên (Đáy là tam giác vuông cân tại A)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "C": [
        -1,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        0,
        3,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "rightAngles": [
      [
        "B",
        "A",
        "C"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_t_right_isos_b": {
    "id": "prism_o_t_right_isos_b",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông cân tại B",
    "name": "Lăng trụ xiên (Đáy là tam giác vuông cân tại B)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "C": [
        2,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        3,
        3,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "rightAngles": [
      [
        "A",
        "B",
        "C"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_t_right_isos_c": {
    "id": "prism_o_t_right_isos_c",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác vuông cân tại C",
    "name": "Lăng trụ xiên (Đáy là tam giác vuông cân tại C)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "C": [
        0.5,
        0,
        0.5
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        1.5,
        3,
        1.5
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "rightAngles": [
      [
        "A",
        "C",
        "B"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_t_isos_a": {
    "id": "prism_o_t_isos_a",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác cân tại A",
    "name": "Lăng trụ xiên (Đáy là tam giác cân tại A)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        1,
        0,
        1
      ],
      "C": [
        -3,
        0,
        1
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        2,
        3,
        2
      ],
      "C'": [
        -2,
        3,
        2
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_t_isos_b": {
    "id": "prism_o_t_isos_b",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác cân tại B",
    "name": "Lăng trụ xiên (Đáy là tam giác cân tại B)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        2,
        0,
        -1
      ],
      "C": [
        2,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        3,
        3,
        0
      ],
      "C'": [
        3,
        3,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  },
  "prism_o_t_isos_c": {
    "id": "prism_o_t_isos_c",
    "topic": "perpendicular",
    "categoryName": "Lăng trụ xiên",
    "subName": "Đáy là tam giác cân tại C",
    "name": "Lăng trụ xiên (Đáy là tam giác cân tại C)",
    "vertices": {
      "A": [
        -1,
        0,
        -1
      ],
      "B": [
        3,
        0,
        -1
      ],
      "C": [
        1,
        0,
        2
      ],
      "A'": [
        0,
        3,
        0
      ],
      "B'": [
        4,
        3,
        0
      ],
      "C'": [
        2,
        3,
        3
      ]
    },
    "faces": [
      [
        "A",
        "B",
        "C"
      ],
      [
        "A'",
        "B'",
        "C'"
      ],
      [
        "A",
        "B",
        "B'",
        "A'"
      ],
      [
        "B",
        "C",
        "C'",
        "B'"
      ],
      [
        "C",
        "A",
        "A'",
        "C'"
      ]
    ],
    "edges": [
      [
        "A",
        "B"
      ],
      [
        "B",
        "C"
      ],
      [
        "C",
        "A"
      ],
      [
        "A'",
        "B'"
      ],
      [
        "B'",
        "C'"
      ],
      [
        "C'",
        "A'"
      ],
      [
        "A",
        "A'"
      ],
      [
        "B",
        "B'"
      ],
      [
        "C",
        "C'"
      ]
    ],
    "labels": [
      "A",
      "B",
      "C",
      "A'",
      "B'",
      "C'"
    ]
  }
};
