using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Category
{
    public record UpdateCategoryDto(
        string Name,
        string? Description,
        string? Slug
    );
}
