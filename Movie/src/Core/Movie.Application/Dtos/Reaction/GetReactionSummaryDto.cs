using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Reaction
{
    public record GetReactionSummaryDto(
    Dictionary<ReactionType, int> Counts,
    ReactionType? MyReaction
);
}
